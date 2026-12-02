import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  MapPin,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCw,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import {
  CAMPUS_LOCATIONS,
  CampusZone,
  ZONE_LABELS,
} from './data/campusLocations';
import { SchoolSceneCanvas } from './scene/SchoolSceneCanvas';

function formatThaiTime(hourFloat: number): { clock: string; period: string; isNight: boolean } {
  const normalized = ((hourFloat % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.round((normalized - h) * 60) % 60;
  const clock = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} น.`;

  if (normalized >= 5.5 && normalized < 8.5) {
    return { clock, period: 'ช่วงเช้า', isNight: false };
  }
  if (normalized >= 8.5 && normalized < 16.5) {
    return { clock, period: 'กลางวัน', isNight: false };
  }
  if (normalized >= 16.5 && normalized < 19.0) {
    return { clock, period: 'ช่วงเย็น · อาทิตย์อัสดง', isNight: false };
  }
  return { clock, period: 'กลางคืน · เปิดไฟอาคาร', isNight: true };
}

export default function App() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cameraRequest, setCameraRequest] = useState<{ id: string | null; nonce: number }>({
    id: null,
    nonce: 0,
  });
  const [zoneFilter, setZoneFilter] = useState<'all' | CampusZone>('all');
  const [timeOfDay, setTimeOfDay] = useState<number>(10.5);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [leftMenuOpen, setLeftMenuOpen] = useState<boolean>(true);

  const timeInfo = useMemo(() => formatThaiTime(timeOfDay), [timeOfDay]);
  const isNightUi = timeInfo.isNight;

  const filteredLocations = useMemo(() => {
    if (zoneFilter === 'all') return CAMPUS_LOCATIONS;
    return CAMPUS_LOCATIONS.filter((loc) => loc.zone === zoneFilter);
  }, [zoneFilter]);

  const selectedLocation = useMemo(
    () => CAMPUS_LOCATIONS.find((l) => l.id === selectedId) ?? null,
    [selectedId],
  );

  const handleSelectLocation = (id: string | null) => {
    setSelectedId(id);
    setCameraRequest((prev) => ({ id, nonce: prev.nonce + 1 }));
  };

  const handleResetOverview = () => {
    setSelectedId(null);
    setCameraRequest((prev) => ({ id: null, nonce: prev.nonce + 1 }));
  };

  const handleStepLocation = (dir: 1 | -1) => {
    if (CAMPUS_LOCATIONS.length === 0) return;
    const currentIdx = selectedId
      ? CAMPUS_LOCATIONS.findIndex((l) => l.id === selectedId)
      : -1;
    const nextIdx =
      currentIdx === -1
        ? 0
        : (currentIdx + dir + CAMPUS_LOCATIONS.length) % CAMPUS_LOCATIONS.length;
    handleSelectLocation(CAMPUS_LOCATIONS[nextIdx].id);
  };

  const surfaceClass = isNightUi
    ? 'bg-slate-900/95 text-slate-100 border-slate-700/80'
    : 'bg-white/95 text-slate-900 border-slate-200/90';

  const mutedTextClass = isNightUi ? 'text-slate-400' : 'text-slate-500';
  const dividerClass = isNightUi ? 'border-slate-800' : 'border-slate-200';

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-sky-200">
      {/* Full-Viewport Interactive 3D Campus */}
      <SchoolSceneCanvas
        selectedId={selectedId}
        cameraRequest={cameraRequest}
        timeOfDay={timeOfDay}
        autoRotate={autoRotate}
        showLabels={showLabels}
        onSelectLocation={handleSelectLocation}
      />

      {/* Top-Left Brand Header */}
      <header className="pointer-events-none fixed top-4 left-4 z-20 flex items-center gap-2.5">
        <div
          className={`pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-xl border shadow-lg transition-colors duration-200 ${surfaceClass}`}
        >
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-sky-600 text-white shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-semibold leading-tight whitespace-nowrap">
              โรงเรียนกาญจนานุเคราะห์
            </h1>
            <p className={`text-xs leading-tight whitespace-nowrap ${mutedTextClass}`}>
              แผนที่ 3 มิติ · อ.เมืองกาญจนบุรี
            </p>
          </div>
          <button
            type="button"
            onClick={() => setLeftMenuOpen((v) => !v)}
            aria-label={leftMenuOpen ? 'ซ่อนเมนูอาคาร' : 'แสดงเมนูอาคาร'}
            title={leftMenuOpen ? 'ซ่อนเมนูอาคาร' : 'แสดงเมนูอาคาร'}
            className={`ml-1 p-2 rounded-lg border transition-colors cursor-pointer ${
              isNightUi
                ? 'border-slate-700 hover:bg-slate-800 text-slate-300'
                : 'border-slate-200 hover:bg-slate-100 text-slate-600'
            }`}
          >
            {leftMenuOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Left Collapsible Building Directory Menu */}
      {leftMenuOpen && (
        <aside
          aria-label="เมนูเลือกอาคารและสถานที่"
          className={`fixed top-22 left-4 bottom-20 z-20 w-72 max-w-[calc(100vw-2rem)] flex flex-col rounded-xl border shadow-xl transition-colors duration-200 ${surfaceClass}`}
        >
          <div className={`px-4 pt-3.5 pb-2.5 border-b ${dividerClass}`}>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h2 className="font-display text-sm font-semibold">
                อาคารและสถานที่ ({filteredLocations.length})
              </h2>
              <button
                type="button"
                onClick={handleResetOverview}
                className="text-xs font-medium text-sky-600 hover:text-sky-500 cursor-pointer whitespace-nowrap"
              >
                ภาพรวมทั้งหมด
              </button>
            </div>

            {/* Interactive Zone Filter Tabs */}
            <div
              className={`grid grid-cols-2 gap-1 p-1 rounded-lg ${
                isNightUi ? 'bg-slate-800' : 'bg-slate-100'
              }`}
            >
              {(['all', 'academic', 'admin', 'sports', 'landmark'] as const).map((zone) => {
                const active = zoneFilter === zone;
                return (
                  <button
                    key={zone}
                    type="button"
                    onClick={() => setZoneFilter(zone)}
                    className={`px-2 py-1.5 text-[11px] font-medium rounded-md truncate transition-colors cursor-pointer ${
                      zone === 'landmark' ? 'col-span-2' : ''
                    } ${
                      active
                        ? isNightUi
                          ? 'bg-sky-600 text-white shadow-sm'
                          : 'bg-white text-slate-900 shadow-sm'
                        : isNightUi
                          ? 'text-slate-300 hover:text-white'
                          : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {ZONE_LABELS[zone]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto campus-scroll p-2 space-y-1">
            {filteredLocations.map((loc) => {
              const isSelected = selectedId === loc.id;
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => handleSelectLocation(loc.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg transition-colors cursor-pointer flex items-start gap-2.5 ${
                    isSelected
                      ? isNightUi
                        ? 'bg-sky-600/25 text-sky-200 border border-sky-500/50'
                        : 'bg-sky-50 text-sky-900 border border-sky-300'
                      : isNightUi
                        ? 'hover:bg-slate-800/80 text-slate-200 border border-transparent'
                        : 'hover:bg-slate-50 text-slate-800 border border-transparent'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                    style={{ backgroundColor: loc.accentColor }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold leading-snug truncate">
                      {loc.name}
                    </div>
                    <div className={`text-[11px] leading-tight truncate mt-0.5 ${mutedTextClass}`}>
                      {loc.zoneLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* Right Day / Night Time-of-Day Control Panel */}
      <aside
        aria-label="แถบปรับเวลากลางวันและกลางคืน"
        className={`fixed top-4 right-4 z-20 w-60 max-w-[calc(100vw-2rem)] rounded-xl border shadow-lg p-3.5 transition-colors duration-200 ${surfaceClass}`}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            {isNightUi ? (
              <Moon className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <Sun className="w-4 h-4 text-amber-500 shrink-0" />
            )}
            <span className="font-display text-xs font-semibold">เวลากลางวัน / กลางคืน</span>
          </div>
          <span className="text-xs font-semibold tabular-nums text-sky-600">
            {timeInfo.clock}
          </span>
        </div>

        <p className={`text-[11px] mb-2.5 ${mutedTextClass}`}>{timeInfo.period}</p>

        <input
          type="range"
          min={5}
          max={23.5}
          step={0.1}
          value={timeOfDay}
          onChange={(e) => setTimeOfDay(parseFloat(e.target.value))}
          aria-label="ปรับเวลาของวัน"
          className="w-full time-slider"
          style={{
            background:
              'linear-gradient(90deg, #1e293b 0%, #fb923c 18%, #38bdf8 48%, #f97316 74%, #0f172a 100%)',
            borderRadius: '9999px',
            height: '8px',
          }}
        />

        <div className="grid grid-cols-4 gap-1 mt-3">
          {[
            { label: 'เช้า', val: 7.5, Icon: Sunrise },
            { label: 'กลางวัน', val: 12.5, Icon: Sun },
            { label: 'เย็น', val: 17.7, Icon: Sunset },
            { label: 'กลางคืน', val: 20.8, Icon: Moon },
          ].map(({ label, val, Icon }) => {
            const active = Math.abs(timeOfDay - val) < 1.1;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setTimeOfDay(val)}
                className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white'
                    : isNightUi
                      ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5 mb-0.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Selected Building Detail Card (Bottom-Right above dock, unobstructed center) */}
      {selectedLocation && (
        <section
          aria-label="ข้อมูลอาคารที่เลือก"
          className={`fixed bottom-20 right-4 z-20 w-80 max-w-[calc(100vw-2rem)] rounded-xl border shadow-xl p-4 transition-colors duration-200 ${surfaceClass}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className={`text-[11px] font-medium ${mutedTextClass}`}>
                {selectedLocation.zoneLabel}
              </div>
              <h3 className="font-display text-sm font-semibold leading-snug mt-0.5">
                {selectedLocation.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              aria-label="ปิดหน้าต่างข้อมูล"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                isNightUi ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className={`text-xs leading-relaxed mt-2 ${isNightUi ? 'text-slate-300' : 'text-slate-600'}`}>
            {selectedLocation.description}
          </p>

          <ul className={`mt-2.5 pt-2.5 border-t space-y-1 text-xs ${dividerClass}`}>
            {selectedLocation.highlights.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: selectedLocation.accentColor }}
                />
                <span className="truncate">{item}</span>
              </li>
            ))}
          </ul>

          <div className={`flex items-center justify-between gap-2 mt-3 pt-2.5 border-t ${dividerClass}`}>
            <button
              type="button"
              onClick={() => handleStepLocation(-1)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                isNightUi ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
              }`}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>ก่อนหน้า</span>
            </button>
            <button
              type="button"
              onClick={handleResetOverview}
              className="text-xs font-medium text-sky-600 hover:text-sky-500 cursor-pointer"
            >
              กลับภาพรวม
            </button>
            <button
              type="button"
              onClick={() => handleStepLocation(1)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                isNightUi ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
              }`}
            >
              <span>ถัดไป</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* Bottom-Center Compact Action Bar */}
      <div className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 z-20 max-w-[95vw]">
        <div
          className={`pointer-events-auto flex items-center gap-1.5 px-3 py-2 rounded-xl border shadow-lg transition-colors duration-200 ${surfaceClass}`}
        >
          <button
            type="button"
            onClick={handleResetOverview}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-600 text-white hover:bg-sky-500 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>ภาพรวมโรงเรียน</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              autoRotate
                ? 'bg-emerald-600 text-white'
                : isNightUi
                  ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>หมุนอัตโนมัติ</span>
          </button>

          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isNightUi
                ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{showLabels ? 'ซ่อนป้ายชื่อ' : 'แสดงป้ายชื่อ'}</span>
          </button>

          <span
            className={`hidden md:inline-block pl-2 ml-1 border-l text-[11px] whitespace-nowrap ${dividerClass} ${mutedTextClass}`}
          >
            ลากเพื่อหมุน 360° · เลื่อนเพื่อซูม · คลิกขวาเพื่อเลื่อน
          </span>
        </div>
      </div>
    </main>
  );
}
