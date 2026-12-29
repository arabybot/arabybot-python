<form method="post" action="/login/code">
    @csrf
    <label for="code">{{ __('The code from WhatsApp') }}</label>
    <input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" required>
    @error('code') <p>{{ $message }}</p> @enderror
    <button>{{ __('Sign in') }}</button>
</form>
