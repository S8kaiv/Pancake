import { HoldConfirmButton } from '@/components/gsap-motion';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useForm } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import { type FormEventHandler, useRef } from 'react';

export default function DeleteUser() {
    const passwordInput = useRef<HTMLInputElement>(null);
    const { data, setData, delete: destroy, processing, reset, errors, clearErrors } = useForm({ password: '' });

    const submitDelete = () => {
        destroy(route('profile.destroy'), {
            preserveScroll: true,
            onSuccess: () => closeModal(),
            onError: () => passwordInput.current?.focus(),
            onFinish: () => reset(),
        });
    };

    const handleFormSubmit: FormEventHandler = (e) => {
        e.preventDefault();
    };

    const closeModal = () => {
        clearErrors();
        reset();
    };

    return (
        <Card className="border-destructive/25 overflow-hidden">
            <CardContent className="p-5 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                        <div
                            className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                            style={{
                                backgroundColor: 'var(--md-error-container)',
                                color: 'var(--md-on-error-container)',
                            }}
                            aria-hidden="true"
                        >
                            <Trash2 className="size-4" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                            <h2 className="text-sm font-semibold tracking-[-0.015em]">Delete account</h2>
                            <p className="text-muted-foreground text-xs leading-relaxed [overflow-wrap:anywhere]">
                                Permanently removes your account and all Pancake data. Cannot be undone.
                            </p>
                        </div>
                    </div>

                    <Dialog>
                        <DialogTrigger asChild>
                            <Button
                                variant="destructive"
                                size="sm"
                                className="pressable ml-12 shrink-0 self-start rounded-full px-4 text-xs sm:ml-0 sm:self-center"
                            >
                                Delete account
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="max-h-[88dvh] overflow-y-auto overscroll-contain sm:max-w-md">
                            <DialogTitle>Are you sure you want to delete your account?</DialogTitle>
                            <DialogDescription>
                                Once your account is deleted, all of its resources and data will also be permanently deleted. Please enter your
                                password to confirm.
                            </DialogDescription>
                            <form className="space-y-5" onSubmit={handleFormSubmit}>
                                <div className="grid gap-2">
                                    <Label htmlFor="password" className="sr-only">
                                        Password
                                    </Label>

                                    <Input
                                        id="password"
                                        type="password"
                                        name="password"
                                        ref={passwordInput}
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                        placeholder="Password"
                                        autoComplete="current-password"
                                    />

                                    <InputError message={errors.password} />
                                </div>

                                <DialogFooter>
                                    <DialogClose asChild>
                                        <Button type="button" variant="secondary" className="pressable rounded-full" onClick={closeModal}>
                                            Cancel
                                        </Button>
                                    </DialogClose>

                                    <HoldConfirmButton onConfirm={submitDelete} disabled={processing} holdingLabel="Keep holding…">
                                        Hold to delete account
                                    </HoldConfirmButton>
                                </DialogFooter>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>
            </CardContent>
        </Card>
    );
}
