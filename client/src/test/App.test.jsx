import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

vi.mock('leaflet', () => {
  const noopChain = () => ({
    addTo: () => noopChain(),
    on: () => noopChain(),
    clearLayers: () => {},
    setView: () => {},
    remove: () => {},
    getBounds: () => ({ getCenter: () => ({ lat: 45.515, lng: -122.673 }) })
  });
  return {
    default: {
      map: () => noopChain(),
      tileLayer: () => noopChain(),
      layerGroup: () => noopChain(),
      polygon: () => noopChain(),
      circle: () => noopChain(),
      marker: () => noopChain(),
      polyline: () => noopChain(),
      divIcon: () => ({}),
      DomEvent: { stopPropagation: () => {} }
    }
  };
});

function mockFetchResponses() {
  globalThis.fetch = vi.fn((url) => {
    const u = String(url);
    if (u.includes('/api/areas')) {
      return Promise.resolve({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          areas: [
            {
              id: 'all',
              name: 'All Pilot Zones — Riverside District',
              shortDescription: 'Pilot corridor',
              center: { lat: 45.5122, lng: -122.6785 },
              zoom: 14,
              landmarks: [{ name: 'Campus Student Union Help Desk', lat: 45.5119, lng: -122.6849 }],
              demoContacts: [
                {
                  label: 'District Pilot Coordination Desk (Sample)',
                  contact: 'Demo Line +1-555-0140',
                  note: 'Verify local emergency numbers.'
                }
              ]
            },
            {
              id: 'riverside-campus',
              name: 'Riverside University Campus',
              shortDescription: 'Campus block',
              center: { lat: 45.5117, lng: -122.6845 },
              zoom: 15,
              landmarks: [{ name: 'Campus Student Union Help Desk', lat: 45.5119, lng: -122.6849 }],
              demoContacts: []
            }
          ]
        })
      });
    }
    if (u.includes('/api/alerts')) {
      return Promise.resolve({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          alerts: [
            {
              id: 'alert-1',
              title: 'Waterfront Esplanade Flood Closure (Demo Sample)',
              message: 'Official sample closure along waterfront.',
              severity: 'critical',
              area: 'Northbridge Waterfront',
              sourceName: 'Riverside Flood Control (Demo Sample)',
              issuedAt: '2026-12-10T10:00:00.000Z',
              expiresAt: '2026-12-15T10:00:00.000Z',
              status: 'active',
              isClosure: true,
              isDemoData: true
            }
          ]
        })
      });
    }
    if (u.includes('/api/help-points')) {
      return Promise.resolve({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          helpPoints: [
            {
              id: 'hp-1',
              name: 'Eastbank Community Assembly Hall (Demo Sample)',
              type: 'assistance_point',
              location: { lat: 45.5092, lng: -122.6652 },
              areaId: 'harbour-east',
              address: '1945 SE Water Ave',
              contact: 'Demo +1-555-0198',
              source: 'Neighbourhood Liaison (Demo Sample)',
              operatingStatus: 'unconfirmed',
              capacityNote: '',
              lastVerifiedAt: '2026-12-10T09:00:00.000Z',
              isDemoData: true
            }
          ]
        })
      });
    }
    if (u.includes('/api/reports')) {
      return Promise.resolve({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ reports: [] })
      });
    }
    return Promise.resolve({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({})
    });
  });
}

describe('SafeRoute UI safety and core user flows', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/');
    mockFetchResponses();
  });

  it('renders emergency disclaimer, demo notice, area selector, and sourced alerts on Home', async () => {
    render(<App />);

    expect(
      screen.getByText(/does not guarantee route safety/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Not for real emergency use/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Select pilot area/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByText(/Waterfront Esplanade Flood Closure \(Demo Sample\)/i)
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/Riverside Flood Control/i)).toBeInTheDocument();
  });

  it('requires privacy consent before submitting a hazard report', async () => {
    window.history.pushState({}, '', '/report');
    render(<App />);

    fireEvent.change(screen.getByLabelText(/Short description/i), {
      target: { value: 'Blocked bicycle lane near Oak Crossing.' }
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Hazard Report/i }));

    expect(
      await screen.findByText(/acknowledge the privacy and consent notice/i)
    ).toBeInTheDocument();
  });

  it('does not imply unconfirmed help locations are open or have capacity', async () => {
    window.history.pushState({}, '', '/help');
    render(<App />);

    expect(
      await screen.findByText(/Eastbank Community Assembly Hall/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Operating status and capacity are unconfirmed/i)
    ).toBeInTheDocument();
  });

  it('displays fallback list view when map tiles are unavailable', async () => {
    window.history.pushState({}, '', '/map');
    render(<App />);

    const fallbackBtn = await screen.findByRole('button', { name: /Test Tile Fallback/i });
    fireEvent.click(fallbackBtn);

    expect(
      await screen.findByText(/Map tile service unavailable:/i)
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Fallback list view/i)).toBeInTheDocument();
  });
});
