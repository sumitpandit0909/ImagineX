import base64
from pydantic import BaseModel, EmailStr
import jwt 
from fastapi import Depends, status, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from config.config import settings

class AuthRequest(BaseModel):
    email: EmailStr
    password: str

class AuthResponse(BaseModel):
    access_token: str
    refresh_token: str
    user_id: str
    email: str

class AuthenticatedUser(BaseModel):
    id: str
    email: str

security = HTTPBearer()

# Initialize JWKS client for asymmetric token verification (ES256)
jwks_url = f"{settings.SUPABASE_URL}/auth/v1/.well-known/jwks.json"
headers = {"apikey": settings.SUPABASE_ANON_KEY}
jwks_client = jwt.PyJWKClient(jwks_url, headers=headers)

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> AuthenticatedUser:
    token = credentials.credentials
    try:
        # Inspect token header for algorithm and key id
        header = jwt.get_unverified_header(token)
        alg = header.get("alg", "HS256")
        kid = header.get("kid")

        if kid:
            # Asymmetric key verification (ES256/RS256)
            signing_key = jwks_client.get_signing_key_from_jwt(token)
            payload = jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                audience="authenticated"
            )
        else:
            # Symmetric key verification (HS256)
            try:
                decoded_secret = base64.b64decode(settings.SUPABASE_JWT_SECRET)
            except Exception:
                decoded_secret = settings.SUPABASE_JWT_SECRET

            payload = jwt.decode(
                token,
                decoded_secret,
                algorithms=["HS256"],
                audience="authenticated"
            )

        user_id = payload.get("sub")
        email = payload.get("email")

        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token: missing subject"
            )

        return AuthenticatedUser(id=user_id, email=email)

    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired"
        )
    
    except jwt.InvalidTokenError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Authentication failed: {str(e)}"
        )




