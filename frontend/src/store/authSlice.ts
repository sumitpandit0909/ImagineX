import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import api from '../utils/api';

interface User {
    id: string;
    email: string;
}

interface AuthState {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    loading: boolean;
    error: string | null;
}

const storedToken = localStorage.getItem('token');
const storedUser = localStorage.getItem('user');

const initialState: AuthState = {
    user: storedUser ? JSON.parse(storedUser) : null,
    token: storedToken,
    isAuthenticated: !!storedToken,
    loading: false,
    error: null
}

export const signUp = createAsyncThunk(
    'auth/signUp',
    async (credentials: { email: string; password: string }, { rejectWithValue }) => {
        try {
            const response = await api.post('/api/auth/signup', credentials);
            return response.data;
        } catch (err: any) {
            return rejectWithValue(err.response?.data?.detail || 'Something went wrong');
        }
    }
);

export const login = createAsyncThunk(
    'auth/login',
    async (credentials: { email: string; password: string }, { rejectWithValue }) => {
        try {
            const response = await api.post('/api/auth/login', credentials);
            return response.data;
        } catch (err: any) {
            return rejectWithValue(err.response?.data?.detail || 'Something went wrong');
        }
    }
);

const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        logout: (state) => {
            state.user = null;
            state.token = null;
            state.isAuthenticated = false;
            state.error = null;
            localStorage.removeItem('token');
            localStorage.removeItem('user');

        },
        clearError: (state) => {
            state.error = null;
        }
    },
    extraReducers: (builder) => {
        builder
            .addCase(signUp.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(signUp.fulfilled, (state, action) => {
                state.loading = false;
                state.isAuthenticated = true;
                state.token = action.payload.access_token;
                state.user = {
                    id: action.payload.user_id,
                    email: action.payload.email
                };
                localStorage.setItem('token', action.payload.access_token);
                localStorage.setItem('user', JSON.stringify(state.user))

            })
            .addCase(signUp.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            .addCase(login.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(login.fulfilled, (state, action) => {
                state.loading = false;
                state.isAuthenticated = true;
                state.token = action.payload.access_token;
                state.user = {
                    id: action.payload.user_id,
                    email: action.payload.email
                };
                localStorage.setItem('token', action.payload.access_token);
                localStorage.setItem('user', JSON.stringify(state.user));
            })
            .addCase(login.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
    }

})

export const { logout, clearError } = authSlice.actions;
export default authSlice.reducer