import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { FALLBACK_AREAS } from '../constants/demoFallback.js';

const AreaContext = createContext(null);

export function AreaProvider({ children }) {
  const [areas, setAreas] = useState(FALLBACK_AREAS);
  const [selectedAreaId, setSelectedAreaId] = useState('all');
  const [areasError, setAreasError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .getAreas()
      .then((data) => {
        if (active && Array.isArray(data?.areas) && data.areas.length > 0) {
          setAreas(data.areas);
          setAreasError('');
        }
      })
      .catch(() => {
        if (active) {
          setAreasError('Unable to reach server area list; showing local pilot defaults.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedArea = areas.find((a) => a.id === selectedAreaId) || areas[0];

  return (
    <AreaContext.Provider
      value={{
        areas,
        selectedAreaId,
        setSelectedAreaId,
        selectedArea,
        areasError
      }}
    >
      {children}
    </AreaContext.Provider>
  );
}

export function useArea() {
  const ctx = useContext(AreaContext);
  if (!ctx) {
    throw new Error('useArea must be used within AreaProvider');
  }
  return ctx;
}
