"use client";

import { useState } from "react";
import { MapPin, Search, X, Crosshair, ExternalLink } from "lucide-react";

type AddressComponents = {
  country?: string;
  state?: string;
  city?: string;
  pincode?: string;
  streetAddress?: string;
};

type MapSelection = {
  latitude: number;
  longitude: number;
  mapAddress: string;
  googleMapsUrl: string;
  components?: AddressComponents;
};

type GeoResult = {
  place_id: number | string;
  display_name: string;
  lat: string;
  lon: string;
  components?: AddressComponents;
};

const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

export function ClinicMapPicker({
  latitude,
  longitude,
  mapAddress,
  googleMapsUrl,
  onSelect,
  title = "Select Clinic Location",
  emptyLabel = "No clinic map location selected yet.",
  searchPlaceholder = "Search clinic, street, landmark, or city...",
  latitudePlaceholder = "e.g. 19.076090",
  longitudePlaceholder = "e.g. 72.877426",
  addressPlaceholder = "Selected clinic address",
}: {
  latitude: number | null;
  longitude: number | null;
  mapAddress: string;
  googleMapsUrl: string;
  onSelect: (loc: MapSelection) => void;
  title?: string;
  emptyLabel?: string;
  searchPlaceholder?: string;
  latitudePlaceholder?: string;
  longitudePlaceholder?: string;
  addressPlaceholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<GeoResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [draftLat, setDraftLat] = useState<string>(latitude !== null ? String(latitude) : "");
  const [draftLng, setDraftLng] = useState<string>(longitude !== null ? String(longitude) : "");
  const [draftAddress, setDraftAddress] = useState<string>(mapAddress || "");
  const [draftComponents, setDraftComponents] = useState<AddressComponents | undefined>(undefined);

  function openModal() {
    setDraftLat(latitude !== null ? String(latitude) : "");
    setDraftLng(longitude !== null ? String(longitude) : "");
    setDraftAddress(mapAddress || "");
    setDraftComponents(undefined);
    setSearchError(null);
    setOpen(true);
  }

  async function handleSearch() {
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch(`/api/location/geocode?q=${encodeURIComponent(q)}`);
      const json = (await res.json()) as { data?: GeoResult[]; error?: { message?: string } };
      if (!res.ok) throw new Error(json.error?.message || "Location search failed.");
      const data = Array.isArray(json.data) ? json.data : [];
      setResults(data);
      if (data.length === 0) {
        setSearchError("No matching locations found. Try a broader search or enter coordinates.");
      }
    } catch {
      setSearchError("Could not reach map search service. You can use GPS or drop a pin via coordinates.");
    } finally {
      setSearching(false);
    }
  }

  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      setSearchError("Geolocation is not supported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setDraftLat(String(lat));
        setDraftLng(String(lng));
        setSearchError(null);
        try {
          const res = await fetch(`/api/location/geocode?lat=${lat}&lng=${lng}`);
          const json = (await res.json()) as { data?: GeoResult[] };
          const first = Array.isArray(json.data) ? json.data[0] : undefined;
          if (first?.display_name) {
            setDraftAddress(first.display_name);
            setDraftComponents(first.components);
            return;
          }
        } catch {
          // Fall back to coordinate label
        }
        if (!draftAddress) setDraftAddress(`Pinned Location (${lat}, ${lng})`);
      },
      () => {
        setSearchError("Unable to access device location. Search for your address or enter coordinates.");
      },
    );
  }

  function handleConfirm() {
    const latNum = Number(draftLat);
    const lngNum = Number(draftLng);
    if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
      setSearchError("Please select a valid latitude (-90 to 90).");
      return;
    }
    if (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180) {
      setSearchError("Please select a valid longitude (-180 to 180).");
      return;
    }
    const cleanAddr = draftAddress.trim() || `Pinned Location (${latNum}, ${lngNum})`;
    const url = `https://www.google.com/maps?q=${latNum},${lngNum}`;
    onSelect({
      latitude: latNum,
      longitude: lngNum,
      mapAddress: cleanAddr,
      googleMapsUrl: url,
      components: draftComponents,
    });
    setOpen(false);
  }

  const hasLocation = latitude !== null && longitude !== null;
  const previewLat = Number(draftLat);
  const previewLng = Number(draftLng);
  const canPreview =
    draftLat !== "" &&
    draftLng !== "" &&
    Number.isFinite(previewLat) &&
    Number.isFinite(previewLng);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={openModal}
          className="btn-secondary inline-flex items-center gap-2 text-xs font-bold"
        >
          <MapPin className="h-4 w-4 text-[var(--primary-button)]" />
          <span>{hasLocation ? "Change Location" : "Select from Map"}</span>
        </button>

        {hasLocation ? (
          <a
            href={googleMapsUrl || `https://www.google.com/maps?q=${latitude},${longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary-button)] hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open in Google Maps</span>
          </a>
        ) : null}
      </div>

      {hasLocation ? (
        <div className="rounded-xl border border-line bg-[#f8fafc] p-3 text-xs text-[var(--text-gray)]">
          <p className="font-semibold text-[var(--navy)]">{mapAddress || "Selected Location"}</p>
          <p className="mt-0.5 font-mono text-[11px]">
            Lat: {latitude}, Lng: {longitude}
          </p>
        </div>
      ) : (
        <p className="text-xs text-muted">{emptyLabel}</p>
      )}

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clinic-map-picker-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/55 p-4 backdrop-blur-xs"
        >
          <div className="surface relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-white p-5 sm:p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close map picker"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-[var(--bg-page)] hover:text-[var(--navy)]"
            >
              <X className="h-4 w-4" />
            </button>

            <h3 id="clinic-map-picker-title" className="text-lg font-bold text-[var(--navy)]">
              {title}
            </h3>
            <p className="mt-1 text-xs text-[var(--text-gray)]">
              Search for your address, use your current location, or pin exact coordinates.
            </p>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1 flex items-center">
                <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleSearch();
                    }
                  }}
                  placeholder={searchPlaceholder}
                  className="has-left-icon w-full text-sm"
                />
              </div>
              <button
                type="button"
                onClick={() => void handleSearch()}
                disabled={searching}
                className="bg-brand shrink-0 px-4 text-xs font-bold min-h-[42px]"
              >
                {searching ? "Searching…" : "Search"}
              </button>
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                className="btn-secondary shrink-0 px-3 text-xs font-semibold min-h-[42px] inline-flex items-center gap-1.5"
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span>Use GPS</span>
              </button>
            </div>

            {searchError ? (
              <p className="mt-2 text-xs font-medium text-red-600">{searchError}</p>
            ) : null}

            {results.length > 0 ? (
              <ul className="mt-3 max-h-40 divide-y divide-line overflow-y-auto rounded-xl border border-line">
                {results.map((item) => (
                  <li key={item.place_id}>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftLat(Number(item.lat).toFixed(6));
                        setDraftLng(Number(item.lon).toFixed(6));
                        setDraftAddress(item.display_name);
                        setDraftComponents(item.components);
                      }}
                      className="w-full px-3 py-2 text-left text-xs hover:bg-[var(--rose-soft)]/50"
                    >
                      <p className="font-medium text-[var(--navy)]">{item.display_name}</p>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[var(--navy)]">Latitude</label>
                <input
                  type="number"
                  step="any"
                  value={draftLat}
                  onChange={(e) => setDraftLat(e.target.value)}
                  placeholder={latitudePlaceholder}
                  className="mt-1 w-full text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--navy)]">Longitude</label>
                <input
                  type="number"
                  step="any"
                  value={draftLng}
                  onChange={(e) => setDraftLng(e.target.value)}
                  placeholder={longitudePlaceholder}
                  className="mt-1 w-full text-sm font-mono"
                />
              </div>
            </div>

            <div className="mt-3">
              <label className="block text-xs font-semibold text-[var(--navy)]">Selected Location Address</label>
              <input
                type="text"
                value={draftAddress}
                onChange={(e) => setDraftAddress(e.target.value)}
                placeholder={addressPlaceholder}
                className="mt-1 w-full text-sm"
              />
            </div>

            {canPreview ? (
              <div className="mt-4 overflow-hidden rounded-xl border border-line">
                <iframe
                  title="Selected map preview"
                  className="h-52 w-full"
                  src={
                    GOOGLE_MAPS_KEY
                      ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(GOOGLE_MAPS_KEY)}&q=${previewLat},${previewLng}&zoom=15`
                      : `https://www.openstreetmap.org/export/embed.html?bbox=${previewLng - 0.01},${previewLat - 0.01},${previewLng + 0.01},${previewLat + 0.01}&layer=mapnik&marker=${previewLat},${previewLng}`
                  }
                />
              </div>
            ) : null}

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="btn-secondary text-xs font-semibold">
                Cancel
              </button>
              <button type="button" onClick={handleConfirm} className="bg-brand text-xs font-bold">
                Confirm Location
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
