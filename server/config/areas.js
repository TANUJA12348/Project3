export const PILOT_AREAS = [
  {
    id: 'all',
    name: 'All Pilot Zones — Riverside District',
    shortDescription: 'Overview of the entire Riverside Campus & Floodplain demonstration corridor.',
    center: { lat: 45.5122, lng: -122.6785 },
    zoom: 14,
    landmarks: [],
    demoContacts: [
      {
        label: 'District Pilot Coordination Desk (Sample)',
        contact: 'Demo Line +1-555-0140 (Simulated — Not Monitored)',
        note: 'Verify and dial your local statutory emergency service number in a real incident.'
      },
      {
        label: 'Public Alert Information Portal (Sample)',
        contact: 'Demo Bulletin Desk — Check local authority radio/web',
        note: 'Do not rely on sample pilot contacts during an actual emergency.'
      }
    ]
  },
  {
    id: 'riverside-campus',
    name: 'Riverside University Campus',
    shortDescription: 'Academic blocks, student plaza, campus help desk, and clinic perimeter.',
    center: { lat: 45.5117, lng: -122.6845 },
    zoom: 15,
    landmarks: [
      { name: 'Campus Student Union Help Desk', lat: 45.5119, lng: -122.6849 },
      { name: 'South Park Blocks & Oak Crossing', lat: 45.5142, lng: -122.6833 },
      { name: 'Marquam Ridge Medical Clinic', lat: 45.5048, lng: -122.6852 }
    ],
    demoContacts: [
      {
        label: 'Campus Operations Desk (Sample)',
        contact: 'Demo Ext 555-0112 (Simulated)',
        note: 'Replace with verified campus security contact prior to live deployment.'
      }
    ]
  },
  {
    id: 'northbridge-basin',
    name: 'Northbridge Waterfront & Basin',
    shortDescription: 'Low-lying riverfront corridor, bridge approaches, and transit stops.',
    center: { lat: 45.5155, lng: -122.6745 },
    zoom: 15,
    landmarks: [
      { name: 'Waterfront Esplanade North Gate', lat: 45.5169, lng: -122.6731 },
      { name: 'Hawthorne West Approach', lat: 45.5131, lng: -122.6742 },
      { name: 'Civic Plaza Shelter Hall', lat: 45.5182, lng: -122.6789 }
    ],
    demoContacts: [
      {
        label: 'Floodplain Watch Liaison (Sample)',
        contact: 'Demo Line +1-555-0174 (Simulated)',
        note: 'Local municipal emergency numbers vary by region; verify locally.'
      }
    ]
  },
  {
    id: 'harbour-east',
    name: 'Harbour East & Transit Yard',
    shortDescription: 'Eastbank industrial corridor, community hall, and rail underpass.',
    center: { lat: 45.5095, lng: -122.6655 },
    zoom: 15,
    landmarks: [
      { name: 'Eastbank Community Assembly Hall', lat: 45.5092, lng: -122.6652 },
      { name: 'Water Ave Rail Underpass', lat: 45.5112, lng: -122.6666 },
      { name: 'SE Division Transit Hub', lat: 45.5051, lng: -122.6641 }
    ],
    demoContacts: [
      {
        label: 'Eastbank Community Support Desk (Sample)',
        contact: 'Demo Line +1-555-0198 (Simulated)',
        note: 'Sample contact only. Follow instructions from local authorities.'
      }
    ]
  }
];

export function getAreaById(areaId) {
  return PILOT_AREAS.find((area) => area.id === areaId) || PILOT_AREAS[0];
}
