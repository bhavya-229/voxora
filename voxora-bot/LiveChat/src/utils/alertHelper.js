import Swal from 'sweetalert2';

/**
 * Standard confirmation dialog or alerts utilizing SweetAlert2.
 */
export const showAlert = (message, title = '', icon = 'info') => {
  return Swal.fire({
    title: title || undefined,
    text: message,
    icon,
    confirmButtonColor: '#714B67',
    confirmButtonText: 'OK',
    customClass: {
      popup: 'rounded-2xl shadow-xl',
      confirmButton: 'px-5 py-2.5 rounded-xl font-bold text-sm transition-all focus:outline-none focus:ring-2 focus:ring-[#714B67]/50 active:scale-95',
    },
    buttonsStyling: true,
  });
};

export const showSuccess = (message, title = 'Success') => {
  return Swal.fire({
    title,
    text: message,
    icon: 'success',
    confirmButtonColor: '#714B67',
    confirmButtonText: 'Great',
    customClass: {
      popup: 'rounded-2xl shadow-xl',
      confirmButton: 'px-5 py-2.5 rounded-xl font-bold text-sm transition-all focus:outline-none focus:ring-2 focus:ring-[#714B67]/50 active:scale-95',
    },
  });
};

export const showError = (message, title = 'Error') => {
  return Swal.fire({
    title,
    text: message,
    icon: 'error',
    confirmButtonColor: '#d33',
    confirmButtonText: 'Dismiss',
    customClass: {
      popup: 'rounded-2xl shadow-xl',
      confirmButton: 'px-5 py-2.5 rounded-xl font-bold text-sm transition-all focus:outline-none focus:ring-2 focus:ring-red-500/50 active:scale-95',
    },
  });
};

export const showWarning = (message, title = 'Warning') => {
  return Swal.fire({
    title,
    text: message,
    icon: 'warning',
    confirmButtonColor: '#714B67',
    confirmButtonText: 'Understood',
    customClass: {
      popup: 'rounded-2xl shadow-xl',
      confirmButton: 'px-5 py-2.5 rounded-xl font-bold text-sm transition-all focus:outline-none focus:ring-2 focus:ring-[#714B67]/50 active:scale-95',
    },
  });
};

export const showConfirm = (message, title = 'Are you sure?', confirmText = 'Yes', cancelText = 'No') => {
  return Swal.fire({
    title,
    text: message,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#714B67',
    cancelButtonColor: '#d33',
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    customClass: {
      popup: 'rounded-2xl shadow-xl',
      confirmButton: 'px-5 py-2.5 rounded-xl font-bold text-sm transition-all focus:outline-none focus:ring-2 focus:ring-[#714B67]/50 active:scale-95 mr-2',
      cancelButton: 'px-5 py-2.5 rounded-xl font-bold text-sm transition-all focus:outline-none focus:ring-2 focus:ring-red-500/50 active:scale-95',
    },
  });
};
