npm i --no-audit --no-fund react react-dom lucide-react clsx tailwind-merge class-variance-authority @base-ui/react tailwindcss @tailwindcss/vite vite typescript@~6.0 @types/react @types/react-dom playwright 2>&1 | tail -3
npx tsc --noEmit 2>&1 | head -40; echo "types done"
npx vite build 2>&1 | tail -6
npx playwright install --with-deps chromium > /dev/null 2>&1
npx vite preview --host 127.0.0.1 --port 4173 > /dev/null 2>&1 &
sleep 4
node shots.mjs
exit 0
