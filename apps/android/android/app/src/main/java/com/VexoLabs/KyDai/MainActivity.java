package com.VexoLabs.KyDai;

import android.content.res.Configuration;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** Máy đổi sáng/tối khi app đang mở: báo cho giao diện biết, không tải lại trang để ván cờ không bị ngắt. */
    @Override
    public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        if (bridge == null || bridge.getWebView() == null) return;
        boolean night = (config.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        bridge.getWebView().evaluateJavascript(
            "window.__night=" + night + ";window.dispatchEvent(new Event('kydai-night'))",
            null
        );
    }
}
