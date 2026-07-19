// Tiny global toast bus — call toast(...) from any client component; <Toaster/> renders the stack.
export type ToastType = 'success' | 'error' | 'info' | 'warning';
export interface ToastMsg { id: number; type: ToastType; message: string }

export function toast(message: string, type: ToastType = 'info') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<ToastMsg>('rd_toast', { detail: { id: Date.now() + Math.random(), type, message } }));
  }
}
