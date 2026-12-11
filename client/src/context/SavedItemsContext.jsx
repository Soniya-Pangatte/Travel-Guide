import { createContext, useContext, useEffect, useState } from 'react';
import { getSavedItems, saveItem, unsaveItem } from '../services/api';
import { useAuth } from './AuthContext';

const emptyItems = { places: [], hotels: [], guides: [] };
const SavedItemsContext = createContext(null);

export function SavedItemsProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState(emptyItems);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pending, setPending] = useState({});
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;

    if (authLoading) return () => { active = false; };
    if (!user) {
      setItems(emptyItems);
      setError('');
      setLoading(false);
      return () => { active = false; };
    }

    setLoading(true);
    setError('');
    getSavedItems()
      .then((data) => {
        if (active) setItems(data.saved || emptyItems);
      })
      .catch(() => {
        if (active) {
          setItems(emptyItems);
          setError('Unable to load saved items. Please try again.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [authLoading, user, retryKey]);

  function isSaved(type, id) {
    return Boolean(items[type]?.some((item) => item._id === id));
  }

  async function toggleSaved(type, id, item) {
    if (!items[type]) throw new Error('This item cannot be saved.');
    const key = `${type}:${id}`;
    setPending((current) => ({ ...current, [key]: true }));
    try {
      const wasSaved = isSaved(type, id);
      if (wasSaved) await unsaveItem(type, id);
      else await saveItem(type, id);
      setItems((current) => ({
        ...current,
        [type]: wasSaved
          ? current[type].filter((savedItem) => savedItem._id !== id)
          : [...current[type], item],
      }));
    } finally {
      setPending((current) => ({ ...current, [key]: false }));
    }
  }

  function isPending(type, id) {
    return Boolean(pending[`${type}:${id}`]);
  }

  function retry() {
    setRetryKey((key) => key + 1);
  }

  return (
    <SavedItemsContext.Provider value={{ items, loading, error, retry, isSaved, isPending, toggleSaved }}>
      {children}
    </SavedItemsContext.Provider>
  );
}

export function useSavedItems() {
  const context = useContext(SavedItemsContext);
  if (!context) throw new Error('useSavedItems must be used within SavedItemsProvider');
  return context;
}