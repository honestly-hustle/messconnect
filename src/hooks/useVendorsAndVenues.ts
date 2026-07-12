import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Vendor, Venue } from '@/types';
import toast from 'react-hot-toast';

export function useVendors(activeOnly = true) {
  return useQuery({
    queryKey: ['vendors', activeOnly],
    queryFn: async () => {
      let query = supabase.from('vendors').select('*').order('name');
      if (activeOnly) query = query.eq('is_active', true);
      const { data, error } = await query;
      if (error) throw error;
      return data as Vendor[];
    },
  });
}

export function useVenues(activeOnly = true) {
  return useQuery({
    queryKey: ['venues', activeOnly],
    queryFn: async () => {
      let query = supabase.from('venues').select('*').order('name');
      if (activeOnly) query = query.eq('is_active', true);
      const { data, error } = await query;
      if (error) throw error;
      return data as Venue[];
    },
  });
}

export function useCreateVendor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const { error } = await supabase.from('vendors').insert({ name });
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Vendor added'); qc.invalidateQueries({ queryKey: ['vendors'] }); },
    onError: (e: any) => toast.error(e.message ?? 'Could not add vendor'),
  });
}

export function useUpdateVendor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name, is_active }: { id: string; name?: string; is_active?: boolean }) => {
      const patch: Record<string, unknown> = {};
      if (name !== undefined) patch.name = name;
      if (is_active !== undefined) patch.is_active = is_active;
      const { error } = await supabase.from('vendors').update(patch).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vendors'] }),
    onError: (e: any) => toast.error(e.message ?? 'Could not update vendor'),
  });
}

export function useCreateVenue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const { error } = await supabase.from('venues').insert({ name });
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Venue added'); qc.invalidateQueries({ queryKey: ['venues'] }); },
    onError: (e: any) => toast.error(e.message ?? 'Could not add venue'),
  });
}

export function useUpdateVenue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name, is_active }: { id: string; name?: string; is_active?: boolean }) => {
      const patch: Record<string, unknown> = {};
      if (name !== undefined) patch.name = name;
      if (is_active !== undefined) patch.is_active = is_active;
      const { error } = await supabase.from('venues').update(patch).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['venues'] }),
    onError: (e: any) => toast.error(e.message ?? 'Could not update venue'),
  });
}
