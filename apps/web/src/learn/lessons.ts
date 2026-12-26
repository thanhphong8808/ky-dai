/** Nội dung học luật. Mỗi bước thực hành đều được test tự giải để chắc chắn làm được. */
export type Goal =
  | { kind: 'read' }
  /** Đen đứng yên, Đỏ phải ăn hết các quân Đen (trừ Tướng) trong số nước cho phép. */
  | { kind: 'eat'; within: number }
  /** Đen đứng yên, đưa một quân tới ô đánh dấu. */
  | { kind: 'reach'; at: string; within: number }
  /** Đi đúng một trong các nước này. */
  | { kind: 'move'; moves: string[] }
  /** Chiếu hết hoặc làm đối phương hết nước, Đen chống đỡ tốt nhất. */
  | { kind: 'win'; within: number }
  /** Tự chạy một đoạn cho xem. */
  | { kind: 'show'; moves: string };

export interface Step {
  text: string;
  /** Lời nhắc khi đi chưa đúng. */
  tip?: string;
  /** Lời khen hoặc giải thích sau khi xong. */
  done?: string;
  fen: string;
  goal: Goal;
}
export interface Lesson {
  id: string;
  title: string;
  about: string;
  /** Quân minh họa ở danh sách bài. */
  piece: number;
  steps: Step[];
}

const START = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1';

export const LESSONS: Lesson[] = [
  {
    id: 'ban-co', title: 'Bàn cờ', about: 'Bàn, sông và cung', piece: 8,
    steps: [
      {
        text: 'Bàn cờ có 9 cột, 10 hàng. Quân đứng ở giao điểm của các đường kẻ, không đứng trong ô. Mỗi bên có 16 quân, Đỏ đi trước.',
        fen: START, goal: { kind: 'read' },
      },
      {
        text: 'Khoảng trống ở giữa là sông, chia đất hai bên. Hình vuông có hai đường chéo là cung, nơi Tướng và Sĩ ở. Ai bắt được Tướng đối phương thì thắng.',
        fen: '2bakab2/9/9/4p4/9/9/4P4/9/9/2BAKAB2 w - - 0 1', goal: { kind: 'read' },
      },
      {
        text: 'Thử đi một nước. Chạm vào quân Pháo bên phải, rồi chạm vào giao điểm được đánh dấu.',
        tip: 'Chọn quân Pháo ở cột 2, tính từ bên phải sang.', done: 'Đây là nước Pháo đầu, cách mở ván phổ biến nhất.',
        fen: START, goal: { kind: 'move', moves: ['h3e3'] },
      },
    ],
  },
  {
    id: 'xe', title: 'Xe', about: 'Đi thẳng, xa bao nhiêu cũng được', piece: 12,
    steps: [
      {
        text: 'Xe đi ngang hoặc dọc, xa bao nhiêu cũng được, miễn là không có quân cản. Muốn ăn quân nào thì đi tới chỗ quân đó. Hãy ăn hết quân Đen trong 2 nước.',
        tip: 'Tìm quân nằm cùng cột hoặc cùng hàng với Xe.',
        fen: '4k4/9/1n5c1/9/9/9/1R7/9/9/3K5 w - - 0 1', goal: { kind: 'eat', within: 2 },
      },
      {
        text: 'Xe không nhảy qua quân khác. Ăn hết 3 quân Đen trong 3 nước.',
        tip: 'Đi vòng: ăn quân này xong phải nhìn thấy ngay quân kế tiếp.', done: 'Xe là quân mạnh nhất trên bàn.',
        fen: '4k4/9/9/1p4n2/9/9/6c2/9/1R7/3K5 w - - 0 1', goal: { kind: 'eat', within: 3 },
      },
    ],
  },
  {
    id: 'phao', title: 'Pháo', about: 'Đi như Xe, ăn phải có ngòi', piece: 13,
    steps: [
      {
        text: 'Pháo đi như Xe. Nhưng muốn ăn quân thì phải nhảy qua đúng một quân ở giữa, gọi là ngòi. Quân làm ngòi có thể là của bất kỳ bên nào. Hãy ăn Mã Đen.',
        tip: 'Ngòi là Tốt đang đứng giữa Pháo và Mã.',
        fen: '4k4/1n7/9/9/1P7/9/9/1C7/9/3K5 w - - 0 1', goal: { kind: 'move', moves: ['b3b9'] },
      },
      {
        text: 'Chưa có ngòi thì phải tìm chỗ có ngòi. Ăn Xe Đen trong 2 nước.',
        tip: 'Đưa Pháo sang cột có một quân đứng chắn trước Xe.', done: 'Đầu ván nhiều ngòi nên Pháo rất mạnh, về cuối ván thì yếu dần.',
        fen: '4k4/6r2/9/9/6P2/9/9/1C7/9/3K5 w - - 0 1', goal: { kind: 'eat', within: 2 },
      },
    ],
  },
  {
    id: 'ma', title: 'Mã', about: 'Một thẳng, một chéo', piece: 11,
    steps: [
      {
        text: 'Mã đi một bước thẳng rồi một bước chéo ra phía ngoài, giống chữ L. Đưa Mã tới ô đánh dấu trong 2 nước.',
        tip: 'Mỗi nước Mã đi 2 giao điểm theo chiều này và 1 giao điểm theo chiều kia.',
        fen: '4k4/9/9/9/9/9/9/2N6/9/3K5 w - - 0 1', goal: { kind: 'reach', at: 'e7', within: 2 },
      },
      {
        text: 'Có quân đứng sát ngay hướng đi thẳng thì Mã bị cản chân, không đi được hướng đó. Ở đây Tốt đang cản Mã đi lên. Ăn Pháo Đen trong 2 nước.',
        tip: 'Hướng lên bị cản, hãy đi ngang trước.', done: 'Cản chân Mã đối phương là một cách phòng thủ rất hay dùng.',
        fen: '4k4/9/9/9/5c3/9/2P6/2N6/9/3K5 w - - 0 1', goal: { kind: 'eat', within: 2 },
      },
    ],
  },
  {
    id: 'tot', title: 'Tốt', about: 'Chỉ tiến, không lùi', piece: 14,
    steps: [
      {
        text: 'Tốt chưa qua sông chỉ được đi thẳng lên từng bước. Qua sông rồi thì được đi ngang nữa, nhưng không bao giờ được lùi. Ăn Mã Đen trong 2 nước.',
        tip: 'Qua sông trước, rồi mới đi ngang.', done: 'Tốt qua sông rất lợi hại, đừng phí Tốt.',
        fen: '4k4/9/9/9/1n7/2P6/9/9/9/3K5 w - - 0 1', goal: { kind: 'eat', within: 2 },
      },
    ],
  },
  {
    id: 'tuong-si', title: 'Tượng và Sĩ', about: 'Hai quân giữ nhà', piece: 10,
    steps: [
      {
        text: 'Tượng đi chéo đúng 2 bước và không được qua sông. Có quân đứng ở giữa đường chéo thì Tượng bị cản. Đưa Tượng tới ô đánh dấu.',
        tip: 'Đi qua ô giữa trước cung.',
        fen: '4k4/9/9/9/9/9/9/9/9/2B2K3 w - - 0 1', goal: { kind: 'reach', at: 'g5', within: 2 },
      },
      {
        text: 'Sĩ đi chéo từng bước và chỉ được ở trong cung. Đưa Sĩ tới ô đánh dấu.',
        tip: 'Từ góc cung, Sĩ phải qua tâm cung.', done: 'Tượng và Sĩ là hàng rào che cho Tướng.',
        fen: '4k4/9/9/9/9/9/9/9/9/3A1K3 w - - 0 1', goal: { kind: 'reach', at: 'f3', within: 2 },
      },
    ],
  },
  {
    id: 'tuong', title: 'Tướng', about: 'Quân phải giữ bằng mọi giá', piece: 8,
    steps: [
      {
        text: 'Tướng đi ngang hoặc dọc từng bước, và không được ra khỏi cung. Tướng cũng ăn được quân. Ăn Pháo Đen trong 2 nước.',
        tip: 'Đi lên rồi sang ngang, hoặc ngược lại.',
        fen: '5k3/9/9/9/9/9/9/9/3c5/4K4 w - - 0 1', goal: { kind: 'eat', within: 2 },
      },
      {
        text: 'Hai Tướng không được nhìn thẳng mặt nhau trên cùng một cột mà không có quân nào ở giữa. Ai đi nước làm lộ mặt Tướng là đi sai luật. Vì vậy Mã đỏ ở đây không đi được. Hãy đưa Tướng sang cột khác để giải thoát cho Mã.',
        tip: 'Đi Tướng sang trái hoặc sang phải.', done: 'Giờ Mã đã được tự do.',
        fen: '4k4/9/9/9/4N4/9/9/9/9/4K4 w - - 0 1', goal: { kind: 'move', moves: ['e1d1', 'e1f1'] },
      },
    ],
  },
  {
    id: 'chieu', title: 'Chiếu tướng', about: 'Ba cách đỡ khi bị chiếu', piece: 16,
    steps: [
      {
        text: 'Dọa ăn Tướng ở nước sau gọi là chiếu. Bị chiếu thì phải đỡ ngay. Cách thứ nhất: chạy Tướng. Xe Đen đang chiếu, hãy đưa Tướng ra chỗ an toàn.',
        tip: 'Rời khỏi cột mà Xe Đen đang đứng.',
        fen: '3k5/9/9/9/4r4/9/9/9/9/4K4 w - - 0 1', goal: { kind: 'move', moves: ['e1f1'] },
      },
      {
        text: 'Cách thứ hai: ăn luôn quân đang chiếu.',
        tip: 'Quân nào của bạn ăn được Xe Đen?',
        fen: '3k5/9/9/9/R3r4/9/9/9/9/3AK4 w - - 0 1', goal: { kind: 'move', moves: ['a6e6'] },
      },
      {
        text: 'Cách thứ ba: đưa một quân vào giữa để che.',
        tip: 'Sĩ hoặc Tượng bước vào giữa Xe và Tướng.', done: 'Riêng Pháo chiếu thì có thêm cách nữa: rút ngòi đi.',
        fen: '3k5/9/9/9/4r4/9/9/9/9/3AKAB2 w - - 0 1', goal: { kind: 'move', moves: ['d1e2', 'f1e2', 'g1e3'] },
      },
    ],
  },
  {
    id: 'chieu-het', title: 'Chiếu hết', about: 'Kết thúc ván cờ', piece: 12,
    steps: [
      {
        text: 'Bị chiếu mà không còn cách đỡ nào là chiếu hết, ván cờ kết thúc. Hãy chiếu hết trong 1 nước.',
        tip: 'Một Xe đã giữ hàng ngang, Xe kia chiếu ở hàng trên cùng.',
        fen: '4k4/1R7/9/9/9/9/9/9/9/R2K5 w - - 0 1', goal: { kind: 'win', within: 1 },
      },
      {
        text: 'Mã và Tướng phối hợp cũng chiếu hết được, nhờ luật cấm lộ mặt Tướng. Chiếu hết trong 1 nước.',
        tip: 'Tướng Đen không được bước sang cột 5 vì có Tướng của bạn ở đó.',
        fen: '3k5/9/3P5/9/2N6/9/9/9/9/4K4 w - - 0 1', goal: { kind: 'win', within: 1 },
      },
      {
        text: 'Khó hơn một chút: thắng trong 2 nước, Đen sẽ chống đỡ.',
        tip: 'Bắt đầu bằng một nước chiếu.', done: 'Bạn đã biết cách kết thúc ván cờ.',
        fen: '9/4k4/9/9/9/1R7/R8/9/9/3K5 w - - 0 1', goal: { kind: 'win', within: 2 },
      },
    ],
  },
  {
    id: 'het-nuoc', title: 'Hết nước đi', about: 'Khác cờ vua: hết nước là thua', piece: 14,
    steps: [
      {
        text: 'Không bị chiếu nhưng không còn nước nào đi được thì vẫn thua, không phải hòa như cờ vua. Hãy làm Đen hết nước đi trong 1 nước.',
        tip: 'Khóa nốt ô còn lại của Tướng Đen, không cần chiếu.', done: 'Bên ít quân hơn vẫn có thể thắng theo cách này.',
        fen: '3k5/4P4/9/4P4/9/9/9/9/9/4K4 w - - 0 1', goal: { kind: 'win', within: 1 },
      },
    ],
  },
  {
    id: 'hoa', title: 'Hòa và lặp nước', about: 'Không được chiếu mãi', piece: 21,
    steps: [
      {
        text: 'Ván cờ hòa khi hai bên đồng ý, khi không bên nào còn Xe, Pháo, Mã, Tốt, hoặc khi mỗi bên đi 50 nước liền không ăn quân.',
        fen: '3aka3/9/4b4/9/9/9/9/4B4/4A4/4KA3 w - - 0 1', goal: { kind: 'read' },
      },
      {
        text: 'Chiếu đi chiếu lại mãi không đổi nước thì bị xử thua. Trong app, thế cờ lặp lần 2 sẽ có cảnh báo, lặp lần 3 thì phân xử. Bấm Xem để thấy Đỏ thua vì chiếu mãi.',
        fen: '3k5/9/9/9/9/4R4/9/9/9/5K3 w - - 0 1',
        goal: { kind: 'show', moves: 'e5d5 d10e10 d5e5 e10d10 e5d5 d10e10 d5e5 e10d10' },
      },
      {
        text: 'Đuổi bắt mãi một quân không có ai bảo vệ cũng bị xử thua. Riêng Tướng và Tốt thì được đuổi thoải mái. Nếu không ai phạm luật mà thế cờ vẫn lặp thì hòa.',
        fen: '4k4/9/9/c8/9/1R7/9/9/9/3K5 w - - 0 1',
        goal: { kind: 'show', moves: 'b5a5 a7b7 a5b5 b7a7 b5a5 a7b7 a5b5 b7a7' },
      },
    ],
  },
  {
    id: 'ky-hieu', title: 'Đọc nước đi', about: 'Pháo 2 bình 5 nghĩa là gì', piece: 13,
    steps: [
      {
        text: 'Mỗi nước đọc theo thứ tự: tên quân, cột đang đứng, hướng đi, rồi số. Cột đếm từ 1 đến 9, từ phải sang trái của bên đi. Đi ngang gọi là bình, số cuối là cột tới. Hãy đi: Pháo 2 bình 5.',
        tip: 'Cột 2 là cột thứ hai tính từ bên phải.', fen: START, goal: { kind: 'move', moves: ['h3e3'] },
      },
      {
        text: 'Đi lên gọi là tiến. Với Mã, Sĩ, Tượng thì số cuối là cột tới. Hãy đi: Mã 8 tiến 7.',
        tip: 'Mã ở cột 8 là con Mã bên trái.', fen: START, goal: { kind: 'move', moves: ['b1c3'] },
      },
      {
        text: 'Với Xe, Pháo, Tốt, Tướng đi dọc thì số cuối là số bước. Đi xuống gọi là thoái. Hãy đi: Xe 4 thoái 2.',
        tip: 'Xe lùi về phía mình 2 bước.', done: 'Bạn đã học hết luật. Vào đấu với máy mức Tập chơi thử nhé.',
        fen: '4k4/9/9/9/5R3/9/9/9/9/3K5 w - - 0 1', goal: { kind: 'move', moves: ['f6f4'] },
      },
    ],
  },
];
