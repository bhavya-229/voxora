import { useState, useCallback } from 'react';
import API from '../utils/apiClient';

export default function usePersonaApi() {
  const [personas, setPersonas] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchPersonas = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await API.get('/personas');
      setPersonas(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Error fetching personas:', err);
      setError(err.response?.data?.error || err.message);
      setPersonas([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createPersona = async (payload) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await API.post('/personas', payload);
      setPersonas((prev) => [res.data, ...prev]);
      return res.data;
    } catch (err) {
      console.error('Error creating persona:', err);
      setError(err.response?.data?.error || err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const updatePersona = async (id, payload) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await API.put(`/personas/${id}`, payload);
      setPersonas((prev) => prev.map((p) => (p.id === id ? res.data : p)));
      return res.data;
    } catch (err) {
      console.error('Error updating persona:', err);
      setError(err.response?.data?.error || err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const deletePersona = async (id) => {
    setIsLoading(true);
    setError(null);
    try {
      await API.delete(`/personas/${id}`);
      setPersonas((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      console.error('Error deleting persona:', err);
      setError(err.response?.data?.error || err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  return {
    personas,
    isLoading,
    error,
    fetchPersonas,
    createPersona,
    updatePersona,
    deletePersona,
  };
}
