'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Loader2, Save, ShieldAlert } from 'lucide-react'
import { getLegacySettings, updateLegacySettings } from '@/lib/legacy-settings'
import { listBeneficiaries } from '@/lib/beneficiaries'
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

    useEffect(() => {
        loadData()
    }, [])

    const loadData = async () => {
        try {
            setLoading(true)
            const [settingsData, beneficiariesData] = await Promise.all([
                getLegacySettings(),
                listBeneficiaries()
            ])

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
                    <div className="flex items-center gap-2">
                        <ShieldAlert className="h-5 w-5 text-amber-500" />
                        <CardTitle>Legacy Transfer Protocol</CardTitle>
                    </div>
                    <CardDescription>
                        Configure what happens to your vault when you are no longer able to access it.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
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
                                How long we should wait after a beneficiary requests access before granting it.
                                We will email you daily during this period.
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
                                How often we should email you to verify you are active.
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
                            This person will receive full ownership of your vault if the protocol is activated.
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
