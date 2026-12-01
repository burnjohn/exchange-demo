<?php

use Illuminate\Support\Facades\Route;

Route::redirect('/', '/finance/financialreport');

// Vue Router (history mode) handles all other pages.
Route::view('/{any}', 'spa')->where('any', '^(?!web-api/).*$')->name('spa');
