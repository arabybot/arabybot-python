<form method="post" action="/login">
    @csrf
    <label for="phone">{{ __('Your WhatsApp number') }}</label>
    <input id="phone" name="phone" type="tel" autocomplete="tel" value="{{ old('phone') }}" required>
    @error('phone') <p>{{ $message }}</p> @enderror
    <button>{{ __('Send the code') }}</button>
</form>
