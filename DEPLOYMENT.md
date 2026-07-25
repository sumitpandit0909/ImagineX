# Deployment Guide: ImagineX

## Architecture
```
Frontend (Vercel)  ──API calls──>  Backend (Render)  ──>  OpenRouter
    │                                      │                   
    │                                      ├── Supabase (Auth + PostgreSQL DB)
    │                                      └── ImageKit (Image Storage)
```

---

## Step 1: Deploy Backend to Render

### Option A: Using render.yaml (Blueprint)
1. Push this repo to GitHub
2. Go to [Render Dashboard](https://dashboard.render.com)
3. Click **"New +"** → **"Blueprint"**
4. Connect your GitHub repo
5. Render will automatically detect `render.yaml` and create a **Web Service** (FastAPI backend)
6. After creation, **manually add all environment variables** in the Render dashboard:
   - `DATABASE_URL` — Your Supabase PostgreSQL connection string
   - `OPENROUTER_API_KEY`
   - `OPENROUTER_TEXT_MODEL`
   - `OPENROUTER_IMAGE_MODEL`
   - `IMAGEKIT_PRIVATE_KEY`
   - `IMAGEKIT_ENDPOINT`
   - `IMAGEKIT_PUBLIC_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_JWT_SECRET`

### Option B: Manual Setup
1. Go to [Render Dashboard](https://dashboard.render.com)
2. Click **"New +"** → **"Web Service"**
3. Connect your GitHub repo
4. Configure:
   - **Name**: `imaginex-backend`
   - **Runtime**: `Python 3`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - **Plan**: Free
5. Add all environment variables from `.env.example` in the Render dashboard

> **Database Note**: The app uses **Supabase PostgreSQL** for both auth and data storage. You do NOT need a separate Render database. Get your `DATABASE_URL` from your Supabase project dashboard (Settings → Database → Connection string → URI).

### After Deployment
Your backend will be available at: `https://imaginex-backend.onrender.com`

---

## Step 2: Deploy Frontend to Vercel

1. In the Vercel Dashboard, click **"Add New"** → **"Project"**
2. Import your GitHub repository
3. Set the **Root Directory** to `frontend`
4. Add environment variable:
   - **Key**: `VITE_API_BASE_URL`
   - **Value**: `https://imaginex-backend.onrender.com`
5. Click **Deploy**

Your frontend will be available at: `https://imaginex.vercel.app` (or your custom domain)

---

## Step 3: Update CORS (Optional but Recommended)

Once you know your Vercel frontend URL, update `main.py`:

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://imaginex.vercel.app",  # Your actual Vercel domain
    ],
    ...
)
```

Then redeploy the backend on Render.

---

## Local Development

### Backend
```bash
# Create virtual environment
python -m venv .venv
.venv\Scripts\activate  # Windows
source .venv/bin/activate  # Mac/Linux

# Install dependencies
pip install -r requirements.txt

# Copy and fill env vars
cp .env.example .env

# Run server
uvicorn main:app --reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

The Vite dev server proxies `/api` requests to `localhost:8000` automatically.

---

## Environment Variables Reference

| Variable | Description | Source |
|---|---|---|
| `OPENROUTER_API_KEY` | OpenRouter API key | [OpenRouter](https://openrouter.ai/keys) |
| `OPENROUTER_TEXT_MODEL` | Text model (e.g., `openai/gpt-4o-mini`) | OpenRouter |
| `OPENROUTER_IMAGE_MODEL` | Image model (e.g., `black-forest-labs/flux-dev`) | OpenRouter |
| `IMAGEKIT_PRIVATE_KEY` | ImageKit private key | [ImageKit](https://imagekit.io/dashboard) |
| `IMAGEKIT_PUBLIC_KEY` | ImageKit public key | ImageKit |
| `IMAGEKIT_ENDPOINT` | ImageKit endpoint URL | ImageKit |
| `SUPABASE_URL` | Supabase project URL | [Supabase](https://supabase.com/dashboard) |
| `SUPABASE_SECRET_KEY` | Supabase service_role key | Supabase |
| `SUPABASE_ANON_KEY` | Supabase anon/public key | Supabase |
| `SUPABASE_JWT_SECRET` | Supabase JWT secret | Supabase (Settings → API → JWT Secret) |
| `DATABASE_URL` | Supabase PostgreSQL connection string | Supabase (Settings → Database → Connection string → URI) |
