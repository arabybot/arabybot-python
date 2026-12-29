@extends('whatsapp-otp::layout')

@section('content')
  <form method="post" action="{{ route("$name.check") }}">
    @csrf
    <label for="code">{{ __('whatsapp-otp::messages.code') }}</label>
    <input class="code" id="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="12" required autofocus @error('code') aria-invalid="true" @enderror aria-describedby="code-note">
    @error('code')
      <p id="code-note" class="bad" role="alert">{{ $message }}</p>
    @else
      <p id="code-note" role="status">{{ session('whatsapp-otp.status') ?? __('whatsapp-otp::messages.code_help', ['phone' => $phone]) }}</p>
    @enderror
    <button class="go">{{ __('whatsapp-otp::messages.enter') }}</button>
  </form>
  <div class="more">
    <form method="post" action="{{ route("$name.resend") }}">@csrf<button>{{ __('whatsapp-otp::messages.resend') }}</button></form>
    <a href="{{ route($name) }}">{{ __('whatsapp-otp::messages.change') }}</a>
  </div>
@endsection
