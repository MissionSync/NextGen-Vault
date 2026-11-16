'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Loader2, Save, ShieldAlert } from 'lucide-react'
import { getConnectedFirm, leaveFirm } from '@/app/firm/actions'
import { ExportVaultButton } from '@/components/export-vault'
import { getLegacySettings, updateLegacySettings } from '@/app/vault/settings'
import { listBeneficiaries } from '@/app/vault/sharing'
import { Beneficiary } from '@/types'
import { LegacySettings } from '@/types/legacy'

export default function SettingsPage() {
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [settings, setSettings] = useState<LegacySettings | null>(null)
    const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([])

    // Form state
    const [delayDays, setDelayDays] = useState(14)
    const [emailFreq, setEmailFreq] = useState(3)
    const [selectedBeneficiary, setSelectedBeneficiary] = useState<string>('')
    const [firmName, setFirmName] = useState<string | null>(null)
    const [leavingFirm, setLeavingFirm] = useState(false)

    useEffect(() => {
        const loadData = async () => {
            try {
                setLoading(true)
                const [settingsData, beneficiariesData, connectedFirm] = await Promise.all([
                    getLegacySettings(),
                    listBeneficiaries(),
                    getConnectedFirm(),
                ])
                setFirmName(connectedFirm)

                setSettings(settingsData)
                setBeneficiaries(beneficiariesData)

                if (settingsData) {
                    setDelayDays(settingsData.activation_delay_days)
                    setEmailFreq(settingsData.email_frequency_days)
                    setSelectedBeneficiary(settingsData.transfer_to_beneficiary_id || '')
                }
            } catch (error) {
                console.error('Failed to load settings:', error)
            } finally {
                setLoading(false)
            }
        }
        void loadData()
    }, [])

    const handleSave = async () => {
        try {
            setSaving(true)
            const updated = await updateLegacySettings({
                activation_delay_days: delayDays,
                email_frequency_days: emailFreq,
                transfer_to_beneficiary_id: selectedBeneficiary || null
            })
            setSettings(updated)
            alert('Settings saved successfully')
        } catch (error) {
            console.error('Failed to save settings:', error)
            alert('Failed to save settings')
        } finally {
            setSaving(false)
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        )
    }

    return (
        <div className="space-y-6 max-w-4xl mx-auto">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
                <p className="text-muted-foreground">Manage your account and legacy preferences.</p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Download everything</CardTitle>
                    <CardDescription>
                        A zip of your decrypted files, a manifest, your activity log, and your beneficiaries.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <ExportVaultButton />
                </CardContent>
            </Card>

            {firmName && (
                <Card>
                    <CardHeader>
                        <CardTitle>Connected firm</CardTitle>
                        <CardDescription>
                            Disconnect from {firmName}. Your vault stays yours, and the firm seat is freed.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button
                            variant="outline"
                            disabled={leavingFirm}
                            onClick={async () => {
                                setLeavingFirm(true)
                                const result = await leaveFirm()
                                setLeavingFirm(false)
                                if (result.error) {
                                    alert(result.error)
                                    return
                                }
                                setFirmName(null)
                            }}
                        >
                            Disconnect from {firmName}
                        </Button>
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardHeader>
                    <div className="flex flex-wrap items-center gap-2">
                        <ShieldAlert className="h-5 w-5 text-amber-500" />
                        <CardTitle>Legacy Transfer Protocol</CardTitle>
                        <Badge variant="secondary">Coming soon</Badge>
                    </div>
                    <CardDescription>
                        Coming soon. You can save these preferences now. Nothing sends check-in emails or releases vault access.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
                        Coming soon. Saving a check-in interval, a release delay, or a beneficiary does not send email and does not grant access.
                    </p>
                    <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="delay">Activation Delay (Days)</Label>
                            <Input
                                id="delay"
                                type="number"
                                min="1"
                                max="365"
                                value={delayDays}
                                onChange={(e) => setDelayDays(parseInt(e.target.value))}
                            />
                            <p className="text-xs text-muted-foreground">
                                Saved for later. This delay is not applied until automatic release ships.
                            </p>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="freq">Check-in Frequency (Days)</Label>
                            <Input
                                id="freq"
                                type="number"
                                min="1"
                                max="30"
                                value={emailFreq}
                                onChange={(e) => setEmailFreq(parseInt(e.target.value))}
                            />
                            <p className="text-xs text-muted-foreground">
                                Saved for later. Check-in emails are not sent yet.
                            </p>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="beneficiary">Primary Beneficiary</Label>
                        <Select value={selectedBeneficiary} onValueChange={setSelectedBeneficiary}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select a beneficiary to receive ownership" />
                            </SelectTrigger>
                            <SelectContent>
                                {beneficiaries.map((b) => (
                                    <SelectItem key={b.id} value={b.id}>
                                        {b.name} ({b.email})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                            Saved for later. Choosing a person does not grant them access.
                        </p>
                    </div>

                    <div className="flex justify-end pt-4">
                        <Button onClick={handleSave} disabled={saving}>
                            {saving ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <Save className="mr-2 h-4 w-4" />
                                    Save Configuration
                                </>
                            )}
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}
