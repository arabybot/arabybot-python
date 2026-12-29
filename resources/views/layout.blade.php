{{-- php artisan vendor:publish --tag=whatsapp-otp-views copies these three files into your application. --}}
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" dir="{{ app()->getLocale() === 'ar' ? 'rtl' : 'ltr' }}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>{{ __('whatsapp-otp::messages.title') }} · {{ config('app.name') }}</title>
<style>
  :root { color-scheme: light dark; --page: #f4f5f4; --card: #fff; --ink: #17201c; --soft: #5a6660; --line: #cdd5d0; --go: #14694a; --go-ink: #fff; --bad: #b3261e; }
  @media (prefers-color-scheme: dark) { :root { --page: #101412; --card: #1a201d; --ink: #edf2ef; --soft: #a5b1ab; --line: #3b4540; --go: #58c394; --go-ink: #0c1a14; --bad: #ff9d94; } }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; min-height: 100dvh; display: grid; place-items: center; padding: 24px 16px; background: var(--page); color: var(--ink); font: 16px/1.6 system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif; }
  main { width: 100%; max-width: 400px; padding: 32px 28px; background: var(--card); border: 1px solid var(--line); border-radius: 14px; }
  h1 { margin: 0 0 20px; font-size: 24px; line-height: 1.3; }
  label { display: block; font-weight: 600; }
  input { width: 100%; margin: 8px 0 6px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 10px; background: var(--page); color: var(--ink); font: inherit; font-size: 18px; direction: ltr; }
  [dir=rtl] input { text-align: right; }
  .code { font-size: 26px; letter-spacing: .3em; text-align: center !important; }
  input:focus-visible, button:focus-visible, a:focus-visible { outline: 3px solid var(--go); outline-offset: 2px; }
  p { margin: 0 0 16px; color: var(--soft); font-size: 14px; }
  .bad { color: var(--bad); }
  .go { width: 100%; padding: 13px; border: 0; border-radius: 10px; background: var(--go); color: var(--go-ink); font: inherit; font-weight: 600; cursor: pointer; }
  .more { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 20px; margin-top: 18px; font-size: 14px; }
  .more button, .more a { padding: 6px 0; border: 0; background: none; color: var(--go); font: inherit; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
</style>
</head>
<body>
<main>
  <h1>{{ __('whatsapp-otp::messages.title') }}</h1>
  @yield('content')
</main>
</body>
</html>
