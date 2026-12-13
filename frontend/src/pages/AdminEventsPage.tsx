import { useCallback, useEffect, useState } from "react";
import { Edit2, Plus, PlusCircle, Search, Trash2, Upload } from "lucide-react";
import { eventsApi } from "../api/endpoints";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { DataTable, type Column } from "../components/DataTable";
import { Input } from "../components/Input";
import { Modal } from "../components/Modal";
import { useToast } from "../context/ToastContext";
import type { EventItem } from "../types";
import {
  extractErrorMessage,
  formatCurrency,
  formatEventDate,
  resolveImageUrl,
} from "../utils/format";

interface EventFormState {
  event_code: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  event_datetime: string;
  ticket_price: string;
  total_seats: string;
  is_featured: boolean;
  image_url: string;
}

const emptyForm = (): EventFormState => ({
  event_code: "",
  name: "",
  description: "",
  venue: "",
  category: "Technology",
  event_datetime: new Date(Date.now() + 7 * 86400000)
    .toISOString()
    .slice(0, 16),
  ticket_price: "49.00",
  total_seats: "100",
  is_featured: false,
  image_url: "",
});

export function AdminEventsPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [form, setForm] = useState<EventFormState>(emptyForm());
  const [saving, setSaving] = useState(false);

  const [seatsTarget, setSeatsTarget] = useState<EventItem | null>(null);
  const [additionalSeats, setAdditionalSeats] = useState("20");
  const [addingSeats, setAddingSeats] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const handleImageFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const { image_url } = await eventsApi.uploadImage(file);
      setForm((f) => ({ ...f, image_url }));
      showToast("Event image uploaded successfully", "success");
    } catch (err) {
      showToast(extractErrorMessage(err, "Image upload failed"), "error");
    } finally {
      setUploadingImage(false);
    }
  };

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await eventsApi.search({
        q: search.trim() || undefined,
        page_size: 50,
        sort_by: "date_asc",
      });
      setEvents(res.items);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load events"), "error");
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const openCreateModal = () => {
    setEditingEvent(null);
    setForm(emptyForm());
    setFormModalOpen(true);
  };

  const openEditModal = (ev: EventItem) => {
    setEditingEvent(ev);
    setForm({
      event_code: ev.event_code,
      name: ev.name,
      description: ev.description,
      venue: ev.venue,
      category: ev.category,
      event_datetime: new Date(ev.event_datetime).toISOString().slice(0, 16),
      ticket_price: ev.ticket_price,
      total_seats: String(ev.total_seats),
      is_featured: ev.is_featured,
      image_url: ev.image_url || "",
    });
    setFormModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const isoDate = new Date(form.event_datetime).toISOString();
      if (editingEvent) {
        await eventsApi.update(editingEvent.id, {
          name: form.name,
          description: form.description,
          venue: form.venue,
          category: form.category,
          event_datetime: isoDate,
          ticket_price: form.ticket_price,
          total_seats: Number(form.total_seats),
          is_featured: form.is_featured,
          image_url: form.image_url || null,
        });
        showToast("Event updated successfully", "success");
      } else {
        await eventsApi.create({
          event_code: form.event_code,
          name: form.name,
          description: form.description,
          venue: form.venue,
          category: form.category,
          event_datetime: isoDate,
          ticket_price: form.ticket_price,
          total_seats: Number(form.total_seats),
          is_featured: form.is_featured,
          image_url: form.image_url || null,
        });
        showToast("Event created successfully", "success");
      }
      setFormModalOpen(false);
      await loadEvents();
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to save event"), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ev: EventItem) => {
    try {
      await eventsApi.remove(ev.id);
      showToast(`Deleted event ${ev.event_code}`, "success");
      await loadEvents();
    } catch (err) {
      showToast(extractErrorMessage(err, "Cannot delete event"), "error");
    }
  };

  const handleAddSeats = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!seatsTarget) return;
    setAddingSeats(true);
    try {
      await eventsApi.addSeats(seatsTarget.id, Number(additionalSeats));
      showToast(`Added ${additionalSeats} seats to ${seatsTarget.name}`, "success");
      setSeatsTarget(null);
      await loadEvents();
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to add seats"), "error");
    } finally {
      setAddingSeats(false);
    }
  };

  const columns: Column<EventItem>[] = [
    {
      key: "event",
      header: "Event",
      render: (ev) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#4F46E5]">
              {ev.event_code}
            </span>
            {ev.is_featured && <Badge variant="warning">Featured</Badge>}
          </div>
          <p className="font-bold text-[#0F172A]">{ev.name}</p>
          <p className="text-xs text-[#64748B]">{ev.venue}</p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (ev) => (
        <span className="text-xs text-[#64748B]">
          {formatEventDate(ev.event_datetime)}
        </span>
      ),
    },
    {
      key: "price",
      header: "Price",
      render: (ev) => (
        <span className="font-bold">{formatCurrency(ev.ticket_price)}</span>
      ),
    },
    {
      key: "inventory",
      header: "Seats",
      render: (ev) => (
        <Badge variant={ev.seats_available === 0 ? "danger" : "success"}>
          {ev.seats_available} / {ev.total_seats}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (ev) => (
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setSeatsTarget(ev);
              setAdditionalSeats("25");
            }}
            title="Add seats"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Seats
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Edit ${ev.name}`}
            onClick={() => openEditModal(ev)}
          >
            <Edit2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Delete ${ev.name}`}
            onClick={() => void handleDelete(ev)}
            className="text-red-500 hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">
            Manage Events
          </h1>
          <p className="text-sm text-[#64748B]">
            Create events, update pricing, monitor seat inventory, and add seats.
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Create Event
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter inventory by name, code, or venue..."
          className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none"
        />
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      ) : (
        <DataTable
          columns={columns}
          rows={events}
          keyExtractor={(ev) => ev.id}
        />
      )}

      {/* Create / Edit Event Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingEvent ? `Edit ${editingEvent.event_code}` : "Create Event"}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Event Code"
              value={form.event_code}
              disabled={Boolean(editingEvent)}
              onChange={(e) =>
                setForm((f) => ({ ...f, event_code: e.target.value }))
              }
              placeholder="GTH-2027-01"
              required
            />
            <Input
              label="Category"
              value={form.category}
              onChange={(e) =>
                setForm((f) => ({ ...f, category: e.target.value }))
              }
              placeholder="Technology"
              required
            />
          </div>

          <Input
            label="Event Name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Gatherly Engineering Summit"
            required
          />

          <Input
            label="Venue"
            value={form.venue}
            onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))}
            placeholder="Moscone Center, San Francisco"
            required
          />

          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              required
              minLength={10}
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#4F46E5] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Date & Time (UTC)"
              type="datetime-local"
              value={form.event_datetime}
              onChange={(e) =>
                setForm((f) => ({ ...f, event_datetime: e.target.value }))
              }
              required
            />
            <Input
              label="Ticket Price ($)"
              type="number"
              step="0.01"
              min="0"
              value={form.ticket_price}
              onChange={(e) =>
                setForm((f) => ({ ...f, ticket_price: e.target.value }))
              }
              required
            />
            <Input
              label="Total Seats"
              type="number"
              min="1"
              value={form.total_seats}
              onChange={(e) =>
                setForm((f) => ({ ...f, total_seats: e.target.value }))
              }
              required
            />
          </div>

          <div className="space-y-2">
            <Input
              label="Image URL (Optional)"
              value={form.image_url}
              onChange={(e) =>
                setForm((f) => ({ ...f, image_url: e.target.value }))
              }
              placeholder="https://images.unsplash.com/... or upload below"
            />
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#172033] hover:bg-slate-100 cursor-pointer transition-colors">
                <Upload className="h-3.5 w-3.5 text-[#4338CA]" />
                {uploadingImage ? "Uploading..." : "Upload Event Image"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageFileChange}
                  className="hidden"
                />
              </label>
              {form.image_url && (
                <img
                  src={resolveImageUrl(form.image_url)}
                  alt="Preview"
                  className="h-10 w-16 rounded-lg object-cover border border-slate-200"
                />
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm font-medium text-[#0F172A]">
            <input
              type="checkbox"
              checked={form.is_featured}
              onChange={(e) =>
                setForm((f) => ({ ...f, is_featured: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-[#4F46E5]"
            />
            Feature in Discovery Spotlight
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFormModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingEvent ? "Save Changes" : "Create Event"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Seats Modal */}
      <Modal
        isOpen={Boolean(seatsTarget)}
        onClose={() => setSeatsTarget(null)}
        title={`Add Seats — ${seatsTarget?.name || ""}`}
      >
        <form onSubmit={handleAddSeats} className="space-y-4">
          <p className="text-sm text-[#64748B]">
            Current capacity:{" "}
            <strong>
              {seatsTarget?.seats_available} / {seatsTarget?.total_seats}
            </strong>{" "}
            available. Additional seats are added atomically inside a database
            lock.
          </p>
          <Input
            label="Additional Seats"
            type="number"
            min="1"
            value={additionalSeats}
            onChange={(e) => setAdditionalSeats(e.target.value)}
            required
          />
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setSeatsTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={addingSeats}>
              Add Seats
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
