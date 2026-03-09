use better_auth::{AuthSession as AuthSessionTrait, AuthUser as AuthUserTrait};
use serde::Serialize;

#[derive(Debug, Serialize)]
#[allow(clippy::module_name_repetitions)]
pub struct AuthenticatedUserResponse {
    pub id: String,
    pub email: Option<String>,
    pub name: Option<String>,
    pub email_verified: bool,
}

#[derive(Debug, Serialize)]
#[allow(clippy::module_name_repetitions)]
pub struct AuthenticatedSessionResponse {
    pub id: String,
    pub expires_at: String,
    pub token: String,
}

#[derive(Debug, Serialize)]
#[allow(clippy::module_name_repetitions)]
pub struct AuthenticatedProfileResponse {
    pub session: AuthenticatedSessionResponse,
    pub user: AuthenticatedUserResponse,
}

impl AuthenticatedProfileResponse {
    #[must_use]
    pub fn from_auth_entities(session: &impl AuthSessionTrait, user: &impl AuthUserTrait) -> Self {
        Self {
            session: AuthenticatedSessionResponse {
                id: session.id().to_string(),
                expires_at: session.expires_at().to_rfc3339(),
                token: session.token().to_string(),
            },
            user: AuthenticatedUserResponse {
                id: user.id().to_string(),
                email: user.email().map(ToOwned::to_owned),
                name: user.name().map(ToOwned::to_owned),
                email_verified: user.email_verified(),
            },
        }
    }
}
