@echo off
cd /d "C:\Users\nt\al-amal-hub"
start "" cmd /c "php artisan serve --host=0.0.0.0 --port=8000"
cd /d "C:\Users\nt\al-amal-hub\frontend"
start "" cmd /c "npx vite preview --host 0.0.0.0 --port 4173"
timeout /t 3 >nul
start http://localhost:4173/login
