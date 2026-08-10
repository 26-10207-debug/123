package com.oneuldo.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import com.google.android.play.core.appupdate.AppUpdateInfo;
import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.UpdateAvailability;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;

public final class MainActivity extends Activity {
    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;
    private AppUpdateManager appUpdateManager;
    private GoogleSignInClient googleSignInClient;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                startActivityForResult(params.createIntent(), 200);
                return true;
            }
        });

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        webView.addJavascriptInterface(new NativeBridge(this), "OneuldoNative");

        setContentView(webView);
        webView.loadUrl("file:///android_asset/index.html");
        NotificationHelper.createChannels(this);
        AppLimitService.start(this);
        appUpdateManager = AppUpdateManagerFactory.create(this);
        googleSignInClient = GoogleSignIn.getClient(this, new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                .requestEmail().requestProfile().build());
    }

    void requestAppUpdate() {
        appUpdateManager.getAppUpdateInfo().addOnSuccessListener(info -> {
            if (info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE
                    && info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)) {
                try { appUpdateManager.startUpdateFlowForResult(info, AppUpdateType.IMMEDIATE, this, 300); }
                catch (Exception error) { notifyUpdateResult("업데이트를 시작할 수 없어요."); }
            } else notifyUpdateResult("현재 최신 버전이에요.");
        }).addOnFailureListener(error -> notifyUpdateResult("업데이트 확인에 실패했어요."));
    }

    void requestGoogleSignIn() { startActivityForResult(googleSignInClient.getSignInIntent(), 400); }

    void signOutGoogle() { googleSignInClient.signOut(); }

    private void notifyUpdateResult(String message) {
        webView.evaluateJavascript("if (typeof toast === 'function') toast(" + org.json.JSONObject.quote(message) + ");", null);
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent result) {
        super.onActivityResult(requestCode, resultCode, result);
        if (requestCode == 200 && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, result));
            fileCallback = null;
        }
        if (requestCode == 400) {
            try {
                GoogleSignInAccount account = GoogleSignIn.getSignedInAccountFromIntent(result).getResult(ApiException.class);
                org.json.JSONObject profile = new org.json.JSONObject();
                profile.put("sub", account.getId()); profile.put("name", account.getDisplayName());
                profile.put("email", account.getEmail()); profile.put("picture", account.getPhotoUrl() == null ? "" : account.getPhotoUrl().toString());
                webView.evaluateJavascript("handleNativeGoogleAccount(" + profile.toString() + ");", null);
            } catch (Exception error) { notifyUpdateResult("Google 로그인에 실패했어요."); }
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (appUpdateManager != null) appUpdateManager.getAppUpdateInfo().addOnSuccessListener(info -> {
            if (info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS)
                try { appUpdateManager.startUpdateFlowForResult(info, AppUpdateType.IMMEDIATE, this, 300); } catch (Exception ignored) { }
        });
        if (webView != null) {
            webView.evaluateJavascript("if (typeof renderPermissions === 'function' && state.screen === 'permissions') renderPermissions();", null);
        }
    }

    @Override
    protected void onDestroy() {
        webView.destroy();
        super.onDestroy();
    }
}
