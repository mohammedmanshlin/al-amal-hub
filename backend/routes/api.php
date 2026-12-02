<?php

use App\Http\Controllers\Api\CustomerContactController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\CustomerNoteController;
use Illuminate\Support\Facades\Route;

Route::middleware(['customer.access'])->group(function (): void {
    // Customers CRUD & Customer 360°
    Route::get('/customers', [CustomerController::class, 'index']);
    Route::post('/customers', [CustomerController::class, 'store']);
    Route::get('/customers/{id}', [CustomerController::class, 'show'])->whereNumber('id');
    Route::put('/customers/{id}', [CustomerController::class, 'update'])->whereNumber('id');
    Route::patch('/customers/{id}', [CustomerController::class, 'update'])->whereNumber('id');
    Route::delete('/customers/{id}', [CustomerController::class, 'destroy'])->whereNumber('id');

    // Customer Contacts (FR-004)
    Route::post('/customers/{id}/contacts', [CustomerContactController::class, 'store'])->whereNumber('id');
    Route::put('/customer-contacts/{contactId}', [CustomerContactController::class, 'update'])->whereNumber('contactId');
    Route::patch('/customer-contacts/{contactId}/primary', [CustomerContactController::class, 'setPrimary'])->whereNumber('contactId');
    Route::delete('/customer-contacts/{contactId}', [CustomerContactController::class, 'destroy'])->whereNumber('contactId');

    // Customer Notes & Interactions (FR-006)
    Route::post('/customers/{id}/notes', [CustomerNoteController::class, 'store'])->whereNumber('id');
    Route::delete('/customer-notes/{noteId}', [CustomerNoteController::class, 'destroy'])->whereNumber('noteId');
});
