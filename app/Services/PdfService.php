<?php

namespace App\Services;

use App\Models\Invoice;
use App\Models\Payment;
use App\Models\SystemSetting;
use Mpdf\Mpdf;
use Mpdf\Output\Destination;

class PdfService
{
    protected function createMpdf(): Mpdf
    {
        $tempDir = storage_path('app/mpdf');
        if (! is_dir($tempDir)) {
            mkdir($tempDir, 0755, true);
        }

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'tempDir' => $tempDir,
            'default_font' => 'dejavusans',
            'margin_left' => 15,
            'margin_right' => 15,
            'margin_top' => 15,
            'margin_bottom' => 15,
        ]);

        $mpdf->SetDirectionality('rtl');
        $mpdf->autoScriptToLang = true;
        $mpdf->autoLangToFont = true;

        return $mpdf;
    }

    public function generateInvoicePdf(Invoice $invoice): string
    {
        $invoice->loadMissing(['customer', 'items', 'payments']);

        $institutionName = SystemSetting::where('setting_key', 'institution_name')->value('setting_value') ?: 'مساحة العمل المشترك';
        $currency = SystemSetting::where('setting_key', 'currency')->value('setting_value') ?: 'SAR';
        $taxNumber = SystemSetting::where('setting_key', 'tax_number')->value('setting_value') ?: '';

        $customerName = $invoice->customer->customer_type->value === 'COMPANY'
            ? ($invoice->customer->company_name . ' (' . $invoice->customer->contact_person . ')')
            : $invoice->customer->full_name;

        $remaining = bcsub((string) $invoice->total_amount, (string) $invoice->paid_amount, 2);

        $itemsHtml = '';
        foreach ($invoice->items as $index => $item) {
            $num = $index + 1;
            $itemsHtml .= "
                <tr>
                    <td style='border: 1px solid #ccc; padding: 8px; text-align: center;'>{$num}</td>
                    <td style='border: 1px solid #ccc; padding: 8px;'>{$item->description}</td>
                    <td style='border: 1px solid #ccc; padding: 8px; text-align: center;'>{$item->quantity}</td>
                    <td style='border: 1px solid #ccc; padding: 8px; text-align: right;'>{$item->unit_price} {$currency}</td>
                    <td style='border: 1px solid #ccc; padding: 8px; text-align: right;'>{$item->line_total} {$currency}</td>
                </tr>
            ";
        }

        $html = "
        <div style='font-family: dejavusans; direction: rtl; text-align: right; color: #333;'>
            <table style='width: 100%; border-bottom: 2px solid #2b6cb0; padding-bottom: 10px; margin-bottom: 20px;'>
                <tr>
                    <td style='width: 60%; vertical-align: top;'>
                        <h1 style='margin: 0; color: #2b6cb0; font-size: 24px;'>{$institutionName}</h1>
                        <p style='margin: 5px 0 0; color: #666;'>الرقم الضريبي: {$taxNumber}</p>
                    </td>
                    <td style='width: 40%; text-align: left; vertical-align: top;'>
                        <h2 style='margin: 0; color: #4a5568; font-size: 20px;'>فاتورة ضريبية</h2>
                        <p style='margin: 5px 0 0; font-size: 14px;'><strong>رقم الفاتورة:</strong> {$invoice->invoice_number}</p>
                        <p style='margin: 3px 0 0; font-size: 14px;'><strong>تاريخ الإصدار:</strong> {$invoice->issue_date->format('Y-m-d')}</p>
                        <p style='margin: 3px 0 0; font-size: 14px;'><strong>تاريخ الاستحقاق:</strong> {$invoice->due_date->format('Y-m-d')}</p>
                        <p style='margin: 3px 0 0; font-size: 14px;'><strong>الحالة:</strong> {$invoice->status->value}</p>
                    </td>
                </tr>
            </table>

            <table style='width: 100%; margin-bottom: 20px; background-color: #f7fafc; padding: 12px; border-radius: 5px;'>
                <tr>
                    <td style='width: 50%; vertical-align: top;'>
                        <h3 style='margin: 0 0 8px; color: #2d3748;'>بيانات العميل:</h3>
                        <p style='margin: 3px 0;'><strong>الاسم:</strong> {$customerName}</p>
                        <p style='margin: 3px 0;'><strong>رمز العميل:</strong> {$invoice->customer->customer_code}</p>
                        <p style='margin: 3px 0;'><strong>الهاتف:</strong> {$invoice->customer->phone}</p>
                    </td>
                    <td style='width: 50%; vertical-align: top;'>
                        <p style='margin: 3px 0;'><strong>البريد الإلكتروني:</strong> {$invoice->customer->email}</p>
                        <p style='margin: 3px 0;'><strong>الهوية / السجل:</strong> {$invoice->customer->id_number}</p>
                        <p style='margin: 3px 0;'><strong>العنوان:</strong> {$invoice->customer->address}</p>
                    </td>
                </tr>
            </table>

            <table style='width: 100%; border-collapse: collapse; margin-bottom: 20px;'>
                <thead>
                    <tr style='background-color: #edf2f7;'>
                        <th style='border: 1px solid #ccc; padding: 8px; width: 5%;'>#</th>
                        <th style='border: 1px solid #ccc; padding: 8px; width: 50%; text-align: right;'>الوصف</th>
                        <th style='border: 1px solid #ccc; padding: 8px; width: 10%; text-align: center;'>الكمية</th>
                        <th style='border: 1px solid #ccc; padding: 8px; width: 15%; text-align: right;'>سعر الوحدة</th>
                        <th style='border: 1px solid #ccc; padding: 8px; width: 20%; text-align: right;'>الإجمالي</th>
                    </tr>
                </thead>
                <tbody>
                    {$itemsHtml}
                </tbody>
            </table>

            <table style='width: 45%; margin-right: auto; margin-left: 0; border-collapse: collapse; margin-bottom: 30px;'>
                <tr>
                    <td style='padding: 6px; border-bottom: 1px solid #e2e8f0;'><strong>المبلغ الخاضع للضريبة:</strong></td>
                    <td style='padding: 6px; border-bottom: 1px solid #e2e8f0; text-align: left;'>{$invoice->subtotal} {$currency}</td>
                </tr>
                <tr>
                    <td style='padding: 6px; border-bottom: 1px solid #e2e8f0;'><strong>ضريبة القيمة المضافة ({$invoice->tax_rate}%):</strong></td>
                    <td style='padding: 6px; border-bottom: 1px solid #e2e8f0; text-align: left;'>{$invoice->tax_amount} {$currency}</td>
                </tr>
                <tr style='font-size: 16px; background-color: #ebf8ff;'>
                    <td style='padding: 8px; border-bottom: 2px solid #2b6cb0; color: #2b6cb0;'><strong>الإجمالي الكلي:</strong></td>
                    <td style='padding: 8px; border-bottom: 2px solid #2b6cb0; text-align: left; color: #2b6cb0;'><strong>{$invoice->total_amount} {$currency}</strong></td>
                </tr>
                <tr>
                    <td style='padding: 6px; border-bottom: 1px solid #e2e8f0;'><strong>المدفوع:</strong></td>
                    <td style='padding: 6px; border-bottom: 1px solid #e2e8f0; text-align: left; color: #38a169;'>{$invoice->paid_amount} {$currency}</td>
                </tr>
                <tr style='font-size: 15px;'>
                    <td style='padding: 6px; color: #e53e3e;'><strong>المتبقي:</strong></td>
                    <td style='padding: 6px; text-align: left; color: #e53e3e;'><strong>{$remaining} {$currency}</strong></td>
                </tr>
            </table>

            <div style='border-top: 1px solid #e2e8f0; padding-top: 15px; margin-top: 40px; font-size: 12px; color: #718096; text-align: center;'>
                شكراً لتعاملكم مع {$institutionName}. تم إصدار هذه الفاتورة إلكترونياً وتعتبر معتمدة.
            </div>
        </div>
        ";

        $mpdf = $this->createMpdf();
        $mpdf->WriteHTML($html);

        return $mpdf->Output('', Destination::STRING_RETURN);
    }

    public function generateReceiptPdf(Payment $payment): string
    {
        $payment->loadMissing(['invoice.customer', 'receiver']);

        $institutionName = SystemSetting::where('setting_key', 'institution_name')->value('setting_value') ?: 'مساحة العمل المشترك';
        $currency = SystemSetting::where('setting_key', 'currency')->value('setting_value') ?: 'SAR';

        $customer = $payment->invoice->customer;
        $customerName = $customer->customer_type->value === 'COMPANY'
            ? ($customer->company_name . ' (' . $customer->contact_person . ')')
            : $customer->full_name;

        $docTitle = $payment->payment_type->value === 'REFUND' ? 'سند استرداد مالي' : 'سند قبض مالي';
        $titleColor = $payment->payment_type->value === 'REFUND' ? '#c53030' : '#2b6cb0';

        $html = "
        <div style='font-family: dejavusans; direction: rtl; text-align: right; color: #333;'>
            <table style='width: 100%; border-bottom: 2px solid {$titleColor}; padding-bottom: 10px; margin-bottom: 20px;'>
                <tr>
                    <td style='width: 60%; vertical-align: top;'>
                        <h1 style='margin: 0; color: {$titleColor}; font-size: 24px;'>{$institutionName}</h1>
                        <p style='margin: 5px 0 0; color: #666;'>سجل مالي معتمد</p>
                    </td>
                    <td style='width: 40%; text-align: left; vertical-align: top;'>
                        <h2 style='margin: 0; color: {$titleColor}; font-size: 20px;'>{$docTitle}</h2>
                        <p style='margin: 5px 0 0; font-size: 14px;'><strong>رقم السند:</strong> {$payment->receipt_number}</p>
                        <p style='margin: 3px 0 0; font-size: 14px;'><strong>تاريخ السند:</strong> {$payment->paid_at->format('Y-m-d H:i')}</p>
                        <p style='margin: 3px 0 0; font-size: 14px;'><strong>رقم الفاتورة:</strong> {$payment->invoice->invoice_number}</p>
                    </td>
                </tr>
            </table>

            <table style='width: 100%; margin-bottom: 25px; background-color: #f7fafc; padding: 15px; border-radius: 5px;'>
                <tr>
                    <td style='width: 50%; vertical-align: top;'>
                        <p style='margin: 5px 0;'><strong>المستلم منه / إليه:</strong> {$customerName}</p>
                        <p style='margin: 5px 0;'><strong>رمز العميل:</strong> {$customer->customer_code}</p>
                        <p style='margin: 5px 0;'><strong>الهاتف:</strong> {$customer->phone}</p>
                    </td>
                    <td style='width: 50%; vertical-align: top;'>
                        <p style='margin: 5px 0;'><strong>طريقة الدفع:</strong> {$payment->payment_method->value}</p>
                        <p style='margin: 5px 0;'><strong>المرجع:</strong> " . ($payment->reference_no ?: 'لا يوجد') . "</p>
                        <p style='margin: 5px 0;'><strong>الموظف المسؤول:</strong> " . ($payment->receiver?->full_name ?: 'النظام') . "</p>
                    </td>
                </tr>
            </table>

            <table style='width: 100%; border-collapse: collapse; margin-bottom: 30px;'>
                <tr style='background-color: #edf2f7; font-size: 18px;'>
                    <th style='border: 1px solid #cbd5e0; padding: 12px; text-align: right; width: 60%;'>البيان</th>
                    <th style='border: 1px solid #cbd5e0; padding: 12px; text-align: left; width: 40%;'>المبلغ</th>
                </tr>
                <tr>
                    <td style='border: 1px solid #cbd5e0; padding: 15px;'>
                        دفعة على الفاتورة رقم {$payment->invoice->invoice_number}
                        " . ($payment->notes ? "<br><span style='color: #718096; font-size: 13px;'>ملاحظات: {$payment->notes}</span>" : '') . "
                    </td>
                    <td style='border: 1px solid #cbd5e0; padding: 15px; text-align: left; font-size: 18px; color: {$titleColor};'>
                        <strong>{$payment->amount} {$currency}</strong>
                    </td>
                </tr>
            </table>

            <div style='border-top: 1px solid #e2e8f0; padding-top: 15px; margin-top: 50px; font-size: 12px; color: #718096; text-align: center;'>
                سند إلكتروني صادر عن نظام {$institutionName}.
            </div>
        </div>
        ";

        $mpdf = $this->createMpdf();
        $mpdf->WriteHTML($html);

        return $mpdf->Output('', Destination::STRING_RETURN);
    }
}

