"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Filter, Search } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/api/client";
import { LPU_ACADEMIC_BLOCKS } from "@/lib/constants/lpu";
import {
  FOUND_ITEM_STATUSES,
  ITEM_CATEGORIES,
  type FoundItem,
} from "@/types/domain";

export default function FoundItemsPage() {
  const { profile, getToken } = useAuth();
  const [items, setItems] = useState<FoundItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [brand, setBrand] = useState("");
  const [colour, setColour] = useState("");
  const [block, setBlock] = useState("All");
  const [status, setStatus] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const fetchItems = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const token = await getToken();
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (category !== "All") params.set("category", category);
      if (brand) params.set("brand", brand);
      if (colour) params.set("colour", colour);
      if (block !== "All") params.set("block", block);
      if (status !== "All") params.set("status", status);
      if (from) params.set("from", from);
      if (to) params.set("to", to);

      const res = await apiRequest<{ items: FoundItem[] }>(
        `/api/found-items?${params.toString()}`,
        token
      );
      setItems(res.items || []);
    } catch (err) {
      console.error("Error loading found items:", err);
    } finally {
      setLoading(false);
    }
  }, [profile, getToken, q, category, brand, colour, block, status, from, to]);

  useEffect(() => {
    void fetchItems();
  }, [fetchItems]);

  return (
    <UmsShell
      title="Found Item Inventory"
      breadcrumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Found Items" },
      ]}
    >
      <div className="space-y-5">
        {/* Filter Bar */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#212121]">
            <Filter className="h-4 w-4 text-[#F58220]" />
            Search &amp; Filter Campus Found Inventory (Sensitive IDs Concealed)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search item, location..."
                className="w-full pl-9 pr-3 py-2 rounded-md border border-slate-300 text-xs focus:outline-none focus:border-[#F58220]"
              />
            </div>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-md border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#F58220]"
            >
              <option value="All">All Categories</option>
              {ITEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Filter by Brand"
              className="px-3 py-2 rounded-md border border-slate-300 text-xs focus:outline-none focus:border-[#F58220]"
            />

            <input
              type="text"
              value={colour}
              onChange={(e) => setColour(e.target.value)}
              placeholder="Filter by Colour"
              className="px-3 py-2 rounded-md border border-slate-300 text-xs focus:outline-none focus:border-[#F58220]"
            />

            <select
              value={block}
              onChange={(e) => setBlock(e.target.value)}
              className="px-3 py-2 rounded-md border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#F58220]"
            >
              <option value="All">All Academic Blocks</option>
              {LPU_ACADEMIC_BLOCKS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="px-3 py-2 rounded-md border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#F58220]"
            >
              <option value="All">All Availability Statuses</option>
              {FOUND_ITEM_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              title="From Date"
              className="px-3 py-2 rounded-md border border-slate-300 text-xs focus:outline-none focus:border-[#F58220]"
            />

            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              title="To Date"
              className="px-3 py-2 rounded-md border border-slate-300 text-xs focus:outline-none focus:border-[#F58220]"
            />
          </div>
        </div>

        {/* Results */}
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <SkeletonBlock key={i} className="h-64 w-full rounded-lg" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
            No found items match the selected filters.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs flex flex-col justify-between"
              >
                <div>
                  <div className="h-44 bg-slate-100 relative overflow-hidden">
                    {item.photoUrls[0] && (
                      <img
                        src={item.photoUrls[0]}
                        alt={item.itemName}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <div className="absolute top-2.5 right-2.5">
                      <StatusBadge status={item.status} />
                    </div>
                  </div>

                  <div className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#F58220]">
                      <span>{item.category}</span>
                      <span className="text-slate-500 font-normal">
                        {item.brand} • {item.colour}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#212121]">
                      {item.itemName}
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {item.description}
                    </p>
                    <p className="text-[11px] text-slate-500 pt-1">
                      <strong>Location:</strong> {item.academicBlock} (
                      {item.foundLocation})
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Found on {new Date(item.foundDateTime).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="px-4 py-3 bg-[#F5F6F8] border-t border-slate-100 flex items-center justify-between">
                  <Link
                    href={`/found-items/${item.id}`}
                    className="w-full text-center py-2 rounded-md bg-[#F58220] text-white text-xs font-semibold hover:bg-[#D96B0F] transition-colors"
                  >
                    View Details / Claim Ownership
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </UmsShell>
  );
}
