export interface Beneficiary {
    id: string;
    user_id: string;
    name: string;
    email: string;
    relation: string | null;
    status: 'pending' | 'active' | 'inactive';
    access_mode: 'immediate' | 'on_release';
    released_at: string | null;
    /** True when a vault_access_grants row exists. File access follows this, not acceptance alone. */
    has_access: boolean;
    invited_at: string | null;
    accepted_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface CreateBeneficiaryInput {
    name: string;
    email: string;
    relation?: string;
    accessMode?: 'immediate' | 'on_release';
}

export interface ActivityLog {
    id: string;
    user_id: string;
    action: string;
    resource_type: string;
    resource_id: string | null;
    metadata: Record<string, unknown> | null;
    ip_address: string | null;
    user_agent: string | null;
    created_at: string;
}
