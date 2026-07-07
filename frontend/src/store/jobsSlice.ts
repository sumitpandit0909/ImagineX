import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import axios from 'axios'
import type { RootState } from './index'


export interface ImageModel {
    id: string;
    status: string;
    image_url: string | null;
    error_message: string | null;
}

export interface JobModel {
    id: string;
    prompt: string;
    num_images: number;
    image_ratio: string;
    status: string;
    created_at: string;
    images: ImageModel[];
}

interface JobState {
    jobs: Record<string, JobModel>;
    modifiedPrompt: string | null;
    loading: boolean;
    error: string | null;
}

const initialState: JobState = {
    jobs: {},
    modifiedPrompt: null,
    loading: false,
    error: null
}

export const createJob = createAsyncThunk(
    'jobs/createJob',
    async (
        jobRequest: {
            prompt: string;
            image_ratio: string;
            num_images: number;
        }, { getState, rejectWithValue }
    ) => {
        try {
            const state = getState() as RootState
            const token = state.auth.token;

            const response = await axios.post('/api/jobs', jobRequest, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });
            return response.data;

        } catch (err: any) {
            return rejectWithValue(err.response?.data?.detail || 'failed to create job')
        }
    }
);

export const fetchJOb = createAsyncThunk(
    'jobs/fetchJOb',
    async (jobId: string, { getState, rejectWithValue }) => {

        try {
            const state = getState() as RootState;
            const token = state.auth.token;

            const response = await axios.get(`/api/job/${jobId}`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });
            return response.data;
        } catch (err: any) {
            return rejectWithValue(err.response?.data?.detail || 'failed to fetch job')
        }
    }
);

export const modifyPrompt = createAsyncThunk(
    'jobs/modifyPrompt',
    async (prompt: string, { rejectWithValue }) => {

        try {
            const response = await axios.post('/api/modify-prompt', null, {
                params: {
                    prompt: prompt
                }
            });
            return response.data.prompt;
        } catch (err: any) {
            return rejectWithValue(err.response?.data?.detail || 'failed to modify prompt');
        }
    }
);

const jobsSlice = createSlice({
    name: 'jobs',
    initialState,
    reducers: {
        updateJobFromSSE: (state, action) => {
            const { id, images, status } = action.payload;
            if (state.jobs[id]) {
                state.jobs[id].status = status;
                if (images) {
                    state.jobs[id].images = images;
                }
            }

        },
        clearModifiedPrompt: (state) => {
            state.modifiedPrompt = null
        }
    },
    extraReducers: (builder) => {
        builder
            .addCase(createJob.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(createJob.fulfilled, (state) => {
                state.loading = false;
            })
            .addCase(createJob.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            .addCase(fetchJOb.fulfilled, (state, action) => {
                state.jobs[action.payload.id] = action.payload;
            })
            // Refine Prompt
            .addCase(modifyPrompt.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(modifyPrompt.fulfilled, (state, action) => {
                state.loading = false;
                state.modifiedPrompt = action.payload;
            })
            .addCase(modifyPrompt.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            });
    }
})


export const { updateJobFromSSE, clearModifiedPrompt } = jobsSlice.actions;
export default jobsSlice.reducer;
