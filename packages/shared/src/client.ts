import type {
  AdminStats,
  AiChatResponse,
  AuthResponse,
  Enquiry,
  Job,
  JobApplication,
  LoginRow,
  OtpRequestResponse,
  Paginated,
  Property,
  PublicProperty,
  SiteVisit,
  User,
} from './types';
import type {
  ApplicationStatus,
  ContactInput,
  EnquiryInput,
  EnquiryStage,
  JobInput,
  OtpRequest,
  OtpVerify,
  PropertyFilter,
  PropertyInput,
  SiteVisitInput,
  VisitStatus,
} from './schemas';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export interface TokenStore {
  getAccess(): string | null;
  getRefresh(): string | null;
  set(tokens: { accessToken: string; refreshToken: string } | null): void;
}

export function memoryTokenStore(): TokenStore {
  let a: string | null = null;
  let r: string | null = null;
  return {
    getAccess: () => a,
    getRefresh: () => r,
    set: (t) => {
      a = t?.accessToken ?? null;
      r = t?.refreshToken ?? null;
    },
  };
}

function qs(params: Record<string, unknown>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
}

/** One API client for web and mobile. */
export function createApiClient(baseUrl: string, tokens: TokenStore, onAuthLost?: () => void) {
  let refreshing: Promise<boolean> | null = null;

  async function tryRefresh(): Promise<boolean> {
    const refreshToken = tokens.getRefresh();
    if (!refreshToken) return false;
    refreshing ??= (async () => {
      try {
        const res = await fetch(`${baseUrl}/api/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) return false;
        const data = (await res.json()) as AuthResponse;
        tokens.set(data);
        return true;
      } catch {
        return false;
      } finally {
        setTimeout(() => (refreshing = null), 0);
      }
    })();
    return refreshing;
  }

  async function raw(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
    const headers = new Headers(init.headers);
    const access = tokens.getAccess();
    if (access) headers.set('Authorization', `Bearer ${access}`);
    if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
    if (res.status === 401 && retry && tokens.getRefresh()) {
      if (await tryRefresh()) return raw(path, init, false);
      tokens.set(null);
      onAuthLost?.();
    }
    if (!res.ok) {
      let body: { error?: string; details?: unknown } = {};
      try {
        body = await res.json();
      } catch {
        /* non-JSON error */
      }
      throw new ApiError(res.status, body.error ?? res.statusText, body.details);
    }
    return res;
  }

  async function json<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await raw(path, init);
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  const post = <T>(path: string, body?: unknown) =>
    json<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
  const put = <T>(path: string, body: unknown) => json<T>(path, { method: 'PUT', body: JSON.stringify(body) });
  const patch = <T>(path: string, body: unknown) => json<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
  const del = <T>(path: string) => json<T>(path, { method: 'DELETE' });

  return {
    raw,
    baseUrl,
    auth: {
      requestOtp: (b: OtpRequest) => post<OtpRequestResponse>('/api/auth/otp/request', b),
      verifyOtp: async (b: OtpVerify) => {
        const r = await post<AuthResponse>('/api/auth/otp/verify', b);
        tokens.set(r);
        return r;
      },
      me: () => json<{ user: User }>('/api/auth/me'),
      logout: async () => {
        const refreshToken = tokens.getRefresh();
        try {
          if (refreshToken) await post('/api/auth/logout', { refreshToken });
        } finally {
          tokens.set(null);
        }
      },
    },
    properties: {
      publicList: (f: PropertyFilter = {}) => json<Paginated<PublicProperty>>(`/api/properties/public${qs(f)}`),
      list: (f: PropertyFilter = {}) => json<Paginated<Property>>(`/api/properties${qs(f)}`),
      get: (id: string) => json<Property>(`/api/properties/${id}`),
      locations: () => json<string[]>('/api/properties/locations'),
    },
    shortlist: {
      list: () => json<Property[]>('/api/shortlist'),
      add: (propertyId: string) => post<{ ok: true }>(`/api/shortlist/${propertyId}`),
      remove: (propertyId: string) => del<{ ok: true }>(`/api/shortlist/${propertyId}`),
    },
    enquiries: {
      create: (b: EnquiryInput) => post<Enquiry>('/api/enquiries', b),
      mine: () => json<Enquiry[]>('/api/enquiries/mine'),
      contact: (b: ContactInput) => post<{ ok: true }>('/api/contact', b),
    },
    visits: {
      create: (b: SiteVisitInput) => post<SiteVisit>('/api/site-visits', b),
      mine: () => json<SiteVisit[]>('/api/site-visits/mine'),
    },
    jobs: {
      list: () => json<Job[]>('/api/jobs'),
      get: (id: string) => json<Job>(`/api/jobs/${id}`),
      apply: (id: string, form: FormData) => json<{ id: string }>(`/api/jobs/${id}/apply`, { method: 'POST', body: form }),
    },
    admin: {
      stats: () => json<AdminStats>('/api/admin/stats'),
      properties: {
        list: (f: PropertyFilter & { published?: string } = {}) => json<Paginated<Property>>(`/api/admin/properties${qs(f)}`),
        get: (id: string) => json<Property>(`/api/admin/properties/${id}`),
        create: (b: PropertyInput) => post<Property>('/api/admin/properties', b),
        update: (id: string, b: PropertyInput) => put<Property>(`/api/admin/properties/${id}`, b),
        setPublished: (id: string, published: boolean) => patch<Property>(`/api/admin/properties/${id}/publish`, { published }),
        remove: (id: string) => del<{ ok: true }>(`/api/admin/properties/${id}`),
        uploadImages: (id: string, form: FormData) =>
          json<Property>(`/api/admin/properties/${id}/images`, { method: 'POST', body: form }),
      },
      users: {
        byDate: (date: string) => json<LoginRow[]>(`/api/admin/users/logins${qs({ date })}`),
        all: (q?: string) => json<(User & { lastLoginAt: string | null; loginCount: number })[]>(`/api/admin/users${qs({ q })}`),
        exportUrl: (date: string, format: 'csv' | 'pdf') => `/api/admin/users/logins/export.${format}${qs({ date })}`,
      },
      enquiries: {
        list: () => json<Enquiry[]>('/api/admin/enquiries'),
        update: (id: string, stage: EnquiryStage, assignedTo?: string) =>
          patch<Enquiry>(`/api/admin/enquiries/${id}`, { stage, assignedTo }),
      },
      visits: {
        list: () => json<SiteVisit[]>('/api/admin/site-visits'),
        update: (id: string, status: VisitStatus) => patch<SiteVisit>(`/api/admin/site-visits/${id}`, { status }),
      },
      jobs: {
        list: () => json<Job[]>('/api/admin/jobs'),
        create: (b: JobInput) => post<Job>('/api/admin/jobs', b),
        update: (id: string, b: JobInput) => put<Job>(`/api/admin/jobs/${id}`, b),
        setOpen: (id: string, open: boolean) => patch<Job>(`/api/admin/jobs/${id}/status`, { open }),
        applications: (jobId?: string) => json<JobApplication[]>(`/api/admin/applications${qs({ jobId })}`),
        setApplicationStatus: (id: string, status: ApplicationStatus) =>
          patch<JobApplication>(`/api/admin/applications/${id}`, { status }),
        resumePath: (applicationId: string) => `/api/admin/applications/${applicationId}/resume`,
      },
      ai: {
        chat: (message: string) => post<AiChatResponse>('/api/admin/ai/chat', { message }),
      },
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
