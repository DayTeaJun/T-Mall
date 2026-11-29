export interface UserType {
  id: string;
  email: string;
  user_name: string;
  level: number;
  profile_image_url?: string | null;
  phone?: string | null;
  status?: string;
  created_at?: string;
  updated_at?: string;
  last_login_at?: string;
  address?: string;

  app_metadata?: {
    provider?: "email" | string;
  };
}

export interface SignInFormData {
  email: string;
  password: string;
}

export interface SignUpFormData {
  email: string;
  username: string;
  password?: string;
  id?: string;
  phone?: string;
  address?: string;
  profile_image_url?: string;
}

export interface UserProfileType {
  id: string;
  user_name: string;
  profile_image_url?: string | null;
  phone: string;
}
