@extends('whatsapp-otp::layout')

@section('content')
  <form method="post" action="{{ route("$name.send") }}">
    @csrf
    <label for="phone">{{ __('whatsapp-otp::messages.phone') }}</label>
    <input id="phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" value="{{ old('phone') }}" required autofocus @error('phone') aria-invalid="true" @enderror aria-describedby="phone-note">
    @error('phone')
      <p id="phone-note" class="bad" role="alert">{{ $message }}</p>
    @else
      <p id="phone-note">{{ __('whatsapp-otp::messages.phone_help') }}</p>
    @enderror
    <button class="go">{{ __('whatsapp-otp::messages.send') }}</button>
  </form>
@endsection
