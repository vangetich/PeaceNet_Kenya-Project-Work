# Deploying PeaceNet Kenya (Hybrid MERN) to Render.com

This repository includes a ready-to-use **`render.yaml` Blueprint** that provisions both services on Render automatically:
1. **`peacenet-kenya-api`** — Express.js + Mongoose + Socket.io backend (`rootDir: server`, health check at `/api/health`)
2. **`peacenet-kenya-web`** — Next.js 15 App Router frontend (proxies `/api/*` same-origin to `peacenet-kenya-api` so JWT HttpOnly cookies work cleanly)

---

## Step 1: Allow Render IPs in MongoDB Atlas
1. Open [MongoDB Atlas](https://cloud.mongodb.com/) → **Security → Network Access**.
2. Click **Add IP Address** → **Allow Access From Anywhere (`0.0.0.0/0`)** → **Confirm**.
   *(Required because Render web services use dynamic outbound IPs.)*

---

## Step 2: Push This Project to GitHub
Your secrets (`.env.local` and `server/.env`) are already excluded in `.gitignore`. Push the repository to GitHub:
```bash
git add .
git commit -m "Prepare PeaceNet Kenya Hybrid MERN for Render deployment"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
git push -u origin main
```

---

## Step 3: Deploy with Render Blueprint (One Click)
1. Sign in at [dashboard.render.com](https://dashboard.render.com/).
2. Click **New + → Blueprint**.
3. Connect your GitHub repository — Render automatically detects `render.yaml`.
4. When prompted for secret environment variables:
   - **`MONGO_URI`** *(required)*: Paste your MongoDB Atlas `mongodb+srv://...` connection string (tip: include `/peacenet_kenya` before `?`).
   - **`GEMINI_API_KEY`** *(optional)*: Add your Gemini API key if you want the Policy Brief Assistant and Voice Transcription enabled in production.
   - **`AFRICASTALKING_API_KEY` & `AFRICASTALKING_WEBHOOK_SECRET`** *(optional)*: Leave blank to run SMS dispatch in sandbox mode.
   - *(Note: `JWT_SECRET`, `CLIENT_URL`, `BACKEND_URL`, and `NEXT_PUBLIC_SOCKET_URL` are generated and wired automatically by `render.yaml`!)*
5. Click **Apply** and wait ~3–5 minutes for both services to build and deploy.

---

## Step 4: Verify Your Live Deployment
- Check backend health: `https://peacenet-kenya-api.onrender.com/api/health` → should return `{"status":"ok", ...}`.
- Open the frontend: `https://peacenet-kenya-web.onrender.com` → sidebar should display **MERN Backend: MongoDB Live**.
- Sign in with a seeded account (password `PeaceNet2026!`) or register a new user.

> **Free Tier Notes:**
> - Render Free services spin down after 15 minutes of inactivity (~30–50s cold start on first visit).
> - Uploaded photos/audio stored in `server/uploads/` use ephemeral disk on the Free plan; for permanent production media storage, attach a Render Persistent Disk on a paid plan or wire S3/Cloudinary.
