#!/usr/bin/env bash
# يشغّل نسخة الإنتاج المبنية (npm run build أولاً) على :3200 مع بيئة اختبار معزولة.
cd "$(dirname "$0")/../.."
export NODE_ENV=production
export MONGO_URI="${LOAD_MONGO:-mongodb://127.0.0.1:27018/waselni_loadtest}"
export JWT_SECRET="loadtest-jwt-secret-0123456789abcdefghijklmnopqrstuv"
export NEXTAUTH_SECRET="loadtest-nextauth-secret-0123456789abcdefghijklmnop"
export NEXTAUTH_URL="http://localhost:3200" APP_ORIGIN="http://localhost:3200"
export AUTH_GOOGLE_ID="" AUTH_GOOGLE_SECRET="" AUTH_APPLE_ID="" AUTH_APPLE_SECRET="" ABLY_API_KEY=""
export SMTP_HOST="127.0.0.1" SMTP_PORT="2525" SMTP_USER="t" SMTP_PASS="t" SMTP_FROM="test@localhost"
export RESEND_API_KEY="" NOTIFICATION_FROM_EMAIL="" TWILIO_ACCOUNT_SID="" TWILIO_AUTH_TOKEN="" TWILIO_WHATSAPP_FROM="" TWILIO_FROM_PHONE=""
export R2_ACCOUNT_ID="" R2_ACCESS_KEY_ID="" R2_SECRET_ACCESS_KEY="" R2_BUCKET=""
export UPSTASH_REDIS_REST_URL="" UPSTASH_REDIS_REST_TOKEN="" SENTRY_DSN="" NEXT_PUBLIC_SENTRY_DSN="" SENTRY_AUTH_TOKEN=""
# يقرأ الخادم IP العميل من هذا الترويسة، فيتيح للسكربتات محاكاة مستخدمين من عناوين مختلفة
export CLIENT_IP_HEADER="x-test-ip"
exec npx next start --port 3200
