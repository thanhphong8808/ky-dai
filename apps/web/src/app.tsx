import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { onBack } from './device.ts';
import { Session, type SessionOptions } from './play/session.ts';
import { Home } from './screens/Home.tsx';
import { LearnList, LessonScreen } from './screens/Learn.tsx';
import { Play } from './screens/Play.tsx';
import { SettingsScreen } from './screens/Settings.tsx';
import { Setup } from './screens/Setup.tsx';

export type Screen =
  | { at: 'home' }
  | { at: 'setup'; mode: 'bot' | 'local' }
  | { at: 'play'; session: Session; from: Screen }
  | { at: 'learn' }
  | { at: 'lesson'; id: string }
  | { at: 'settings' };

const HOME: Screen = { at: 'home' };

export function AppRoot(): ReactElement {
  const [screen, setScreen] = useState<Screen>(HOME);
  /** Màn hình đang mở có thể chặn nút lùi (ví dụ để đóng bảng hoặc hỏi trước khi rời ván). */
  const guard = useRef<(() => boolean) | null>(null);

  const back = useCallback((): boolean => {
    if (guard.current?.()) return true;
    if (screen.at === 'home') return false;
    setScreen(screen.at === 'lesson' ? { at: 'learn' } : HOME);
    return true;
  }, [screen]);
  useEffect(() => onBack(back), [back]);
  useEffect(() => {
    // Chrome mới trả về Promise từ scrollTo, không được để effect trả về nó
    window.scrollTo(0, 0);
  }, [screen]);

  const start = (o: SessionOptions): void => setScreen({ at: 'play', session: new Session(o), from: HOME });

  switch (screen.at) {
    case 'home':
      return (
        <Home
          onBot={() => setScreen({ at: 'setup', mode: 'bot' })}
          onLocal={() => setScreen({ at: 'setup', mode: 'local' })}
          onLearn={() => setScreen({ at: 'learn' })}
          onSettings={() => setScreen({ at: 'settings' })}
          onResume={() => {
            const s = Session.resume();
            if (s) setScreen({ at: 'play', session: s, from: HOME });
          }}
        />
      );
    case 'setup':
      return <Setup mode={screen.mode} onBack={back} onStart={start} />;
    case 'play':
      return (
        <Play
          key={sessionKey(screen.session)}
          session={screen.session}
          guard={guard}
          onLeave={() => setScreen(HOME)}
          onAgain={() => start(screen.session.options)}
          onNew={() => setScreen({ at: 'setup', mode: screen.session.options.mode })}
        />
      );
    case 'learn':
      return <LearnList onBack={back} onOpen={(id) => setScreen({ at: 'lesson', id })} />;
    case 'lesson':
      return <LessonScreen key={screen.id} id={screen.id} onBack={back} onOpen={(id) => setScreen({ at: 'lesson', id })} />;
    case 'settings':
      return <SettingsScreen onBack={back} />;
  }
}

const ids = new WeakMap<Session, number>();
let nextId = 1;
function sessionKey(s: Session): number {
  if (!ids.has(s)) ids.set(s, nextId++);
  return ids.get(s)!;
}
