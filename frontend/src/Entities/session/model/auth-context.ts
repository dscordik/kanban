import type {User} from "./types.ts";
import {createContext} from "react";

interface AuthContextType{
    user:User | null,
    isLoading:boolean,
    login:(email:string, password:string) => Promise<void>,
    register:(email:string, password:string, firstName?:string) => Promise<void>,
    logout: () => void
}

export const AuthContext = createContext<AuthContextType | null>(null)
