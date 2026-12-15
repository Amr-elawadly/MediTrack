import { useContext } from 'react';
import { MedicineContext } from '../context/MedicineContext';

export function useMedicines() {
  const ctx = useContext(MedicineContext);
  if (!ctx) {
    throw new Error('useMedicines must be used within a MedicineProvider');
  }
  return ctx;
}
