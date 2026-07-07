import React, { createContext, useContext } from 'react'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { 
  signUp as signUpThunk, 
  login as loginThunk, 
  logout as logoutAction, 
  clearError as clearErrorAction 
} from '../store/authSlice';


interface AuthContextType {
    user: {
        id: string
        email: string
    } | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    error: string | null;
    signUp: (credentials: { email: string; password: string }) => Promise<void>;
    login: (credentials: { email: string; password: string }) => Promise<void>;
    logout: () => void;
    clearError: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const dispatch = useAppDispatch()
    const { user, isAuthenticated, loading, error } = useAppSelector((state) => state.auth);
    
    const signUp = async (credentials: { email: string; password: string }) => {
        await dispatch(signUpThunk(credentials));
    }
    
    const login = async (credentials: { email: string; password: string }) => {
        await dispatch(loginThunk(credentials));
    }
    
    const logout = () => {
        dispatch(logoutAction())
    }
    
    const clearError = () => {
        dispatch(clearErrorAction())
    }
    
    return (
        <AuthContext.Provider
            value={{
                user,
                isAuthenticated,
                isLoading: loading, // Maps loading state to isLoading
                error,
                signUp,
                login,
                logout,
                clearError,
            }}
        >
            {children}
        </AuthContext.Provider>
    )
}

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within AuthProvider')
    }
    return context;
}