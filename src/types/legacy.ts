export interface LegacySettings {
    user_id: string;
    activation_delay_days: number;
    email_frequency_days: number;
    status: 'active' | 'pending_transfer' | 'transferred';
    transfer_to_beneficiary_id: string | null;
    last_active_at: string;
    created_at: string;
    updated_at: string;
}

export interface UpdateLegacySettingsInput {
    activation_delay_days?: number;
    email_frequency_days?: number;
    transfer_to_beneficiary_id?: string | null;
}
