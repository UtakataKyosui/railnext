use axum::http::StatusCode;
use loco_rs::testing::prelude::*;
use loco_with_nextjs::app::App;
use serial_test::serial;
use uuid::Uuid;

#[tokio::test]
#[serial]
async fn can_complete_better_auth_cookie_flow() {
    let config = RequestConfigBuilder::new().save_cookies(true).build();
    let cookie_name = std::env::var("BETTER_AUTH_COOKIE_NAME")
        .unwrap_or_else(|_| "loco-better-auth.session-token".to_string());

    request_with_config::<App, _, _>(config, |request, _ctx| async move {
        let email = format!("{}@example.com", Uuid::new_v4());
        let password = "password123";

        let sign_up = request
            .post("/api/auth/sign-up/email")
            .json(&serde_json::json!({
                "email": email,
                "password": password,
                "name": "Bridge User",
            }))
            .await;

        sign_up.assert_status(StatusCode::OK);
        assert!(sign_up.maybe_cookie(&cookie_name).is_some());

        let session = request.get("/api/auth/get-session").await;
        session.assert_status(StatusCode::OK);
        session.assert_json_contains(&serde_json::json!({
            "user": {
                "email": email,
                "name": "Bridge User",
            }
        }));

        let profile = request.get("/api/me").await;
        profile.assert_status(StatusCode::OK);
        profile.assert_json_contains(&serde_json::json!({
            "user": {
                "email": email,
                "name": "Bridge User",
            }
        }));

        let sign_out = request
            .post("/api/auth/sign-out")
            .json(&serde_json::json!({}))
            .await;
        sign_out.assert_status(StatusCode::OK);

        request
            .get("/api/auth/get-session")
            .await
            .assert_status(StatusCode::UNAUTHORIZED);
        request
            .get("/api/me")
            .await
            .assert_status(StatusCode::UNAUTHORIZED);
    })
    .await;
}
