import { useVendors, useVenues } from '@/hooks/useVendorsAndVenues';

/** The venue and vendor selects shared by both "new post" forms. */
export default function TagFields({ venueId, vendorId, onVenue, onVendor }: {
  venueId: string; vendorId: string; onVenue: (id: string) => void; onVendor: (id: string) => void;
}) {
  const { data: vendors } = useVendors();
  const { data: venues } = useVenues();
  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label htmlFor="tag-venue" className="label">Where</label>
        <select id="tag-venue" className="input" value={venueId} onChange={(e) => onVenue(e.target.value)}>
          <option value="">Anywhere</option>
          {venues?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="tag-vendor" className="label">Vendor</label>
        <select id="tag-vendor" className="input" value={vendorId} onChange={(e) => onVendor(e.target.value)}>
          <option value="">Not sure</option>
          {vendors?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
      </div>
    </div>
  );
}
