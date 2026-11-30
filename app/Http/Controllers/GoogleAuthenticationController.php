<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class GoogleAuthenticationController extends Controller
{
    public function redirect(Request $request): RedirectResponse
    {
        $state = Str::random(40);
        $request->session()->put('google_oauth_state', $state);

        $query = http_build_query([
            'client_id' => config('services.google.client_id'),
            'redirect_uri' => config('services.google.redirect'),
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $state,
            'access_type' => 'online',
            'prompt' => 'select_account',
        ]);

        return redirect()->away('https://accounts.google.com/o/oauth2/v2/auth?'.$query);
    }

    public function callback(Request $request): RedirectResponse
    {
        $state = $request->string('state')->toString();
        $storedState = $request->session()->pull('google_oauth_state');

        if ($storedState === null || $state === '' || ! hash_equals($storedState, $state)) {
            abort(419, 'Invalid Google authentication state.');
        }

        if ($request->filled('error') || ! $request->filled('code')) {
            return $this->redirectWithError('Google sign-in was cancelled.');
        }

        try {
            $tokenResponse = Http::asForm()
                ->timeout(10)
                ->post('https://oauth2.googleapis.com/token', [
                    'client_id' => config('services.google.client_id'),
                    'client_secret' => config('services.google.client_secret'),
                    'code' => $request->string('code')->toString(),
                    'grant_type' => 'authorization_code',
                    'redirect_uri' => config('services.google.redirect'),
                ]);

            if ($tokenResponse->failed() || ! $tokenResponse->json('access_token')) {
                return $this->redirectWithError('Google sign-in could not be completed.');
            }

            $profileResponse = Http::withToken($tokenResponse->json('access_token'))
                ->timeout(10)
                ->get('https://www.googleapis.com/oauth2/v3/userinfo');

            if ($profileResponse->failed()) {
                return $this->redirectWithError('Google sign-in could not be completed.');
            }
        } catch (RequestException) {
            return $this->redirectWithError('Google sign-in is temporarily unavailable.');
        }

        $profile = $profileResponse->json();
        $email = strtolower(trim((string) ($profile['email'] ?? '')));

        if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)
            || ! (bool) ($profile['email_verified'] ?? false)) {
            return $this->redirectWithError('Google did not provide a verified email address.');
        }

        $user = User::where('email', $email)->first();

        if ($user === null) {
            $user = new User;
            $user->name = trim((string) ($profile['name'] ?? $email));
            $user->email = $email;
            $user->password = Str::random(64);
        }

        $user->email_verified_at ??= now();
        $user->save();

        Auth::login($user, remember: true);
        $request->session()->regenerate();

        return redirect()->intended(config('fortify.home'));
    }

    private function redirectWithError(string $message): RedirectResponse
    {
        return redirect()->route('login')->withErrors(['email' => $message]);
    }
}
