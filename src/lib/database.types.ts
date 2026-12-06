// Hand-written to match supabase/migrations/0001_notes.sql.
// Regenerate with: npx supabase gen types typescript --project-id <ref> > src/lib/database.types.ts

export type RemoteNote = {
  id: string;
  user_id: string;
  title: string;
  body: string;
  deleted: boolean;
  updated_at: string;
  server_updated_at: string;
};

export type RemoteNoteInsert = {
  id: string;
  user_id?: string;
  title?: string;
  body?: string;
  deleted?: boolean;
  updated_at: string;
  server_updated_at?: string;
};

export type Database = {
  public: {
    Tables: {
      notes: {
        Row: RemoteNote;
        Insert: RemoteNoteInsert;
        Update: Partial<RemoteNoteInsert>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
