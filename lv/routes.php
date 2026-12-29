
use App\Http\Controllers\WhatsAppLoginController;

Route::middleware('guest')->group(function () {
    Route::view('/login', 'whatsapp.phone')->name('login');
    Route::view('/login/code', 'whatsapp.code')->name('whatsapp.code');
    Route::post('/login', [WhatsAppLoginController::class, 'send'])->middleware('throttle:5,1');
    Route::post('/login/code', [WhatsAppLoginController::class, 'check'])->middleware('throttle:10,1');
});
