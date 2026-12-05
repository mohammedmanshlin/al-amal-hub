<?php

namespace Database\Factories;

use App\Enums\CustomerType;
use App\Models\Customer;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class CustomerFactory extends Factory
{
    protected $model = Customer::class;

    public function definition(): array
    {
        return [
            'customer_code' => 'CUS-' . fake()->unique()->numerify('######'),
            'customer_type' => CustomerType::INDIVIDUAL,
            'full_name' => fake()->name(),
            'company_name' => null,
            'id_number' => fake()->numerify('##########'),
            'contact_person' => null,
            'phone' => fake()->unique()->phoneNumber(),
            'email' => fake()->unique()->safeEmail(),
            'address' => fake()->address(),
            'notes' => null,
            'is_active' => true,
            'created_by' => User::first()?->id ?? 1,
        ];
    }
}

