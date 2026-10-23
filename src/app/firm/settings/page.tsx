import { redirect } from 'next/navigation'
import { firmLogoUrl } from '@/lib/firms/brand-style'
import { requireFirmMember } from '@/lib/firms/membership'
import { FirmSettingsForm } from './form'

export const dynamic = 'force-dynamic'

export default async function FirmSettingsPage() {
    const { firm, role } = await requireFirmMember()
    if (role !== 'owner') redirect('/firm')

    return (
        <FirmSettingsForm
            name={firm.name}
            brandColor={firm.brand_color}
            supportEmail={firm.support_email}
            logoUrl={firmLogoUrl(firm.logo_path)}
        />
    )
}
