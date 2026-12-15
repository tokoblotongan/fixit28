import { useCallback, useState } from 'react';
import { supabase } from '../../lib/supabase';

interface UseAdminRpcResult<
  TData,
  TParams extends Record<string, unknown> | undefined = undefined,
> {
  data: TData | null;
  loading: boolean;
  error: string | null;
  execute: (params?: TParams) => Promise<TData | null>;
}

export function useAdminRpc<
  TData,
  TParams extends Record<string, unknown> | undefined = undefined,
>(rpcName: string): UseAdminRpcResult<TData, TParams> {
  const [data, setData] = useState<TData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const execute = useCallback(
    async (params?: TParams): Promise<TData | null> => {
      setLoading(true);
      setError(null);
      try {
        const { data: rpcData, error: rpcError } = params
          ? await supabase.rpc(rpcName, params)
          : await supabase.rpc(rpcName);

        if (rpcError) {
          throw new Error(rpcError.message || 'Gagal memuat data dari server.');
        }

        const typed = rpcData as TData;
        setData(typed);
        return typed;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Terjadi kesalahan saat menghubungi server.';
        setError(message);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [rpcName]
  );

  return { data, loading, error, execute };
}
