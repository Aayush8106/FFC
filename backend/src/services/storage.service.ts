import { mkdirSync , rmSync } from 'node:fs';
import { join } from 'node:path';

export const FOLDER_STORAGE_BYTES = 5 * 1024;
const USERS_STORAGE_PATH = '/mnt/cdn/FFC/users';

const sanitizeFolderName = (username: string): string => {
  return username.trim().replace(/[<>:"/\\|?*]/g, '_');
};

const getUserFolderPath = (userId: string, username: string): string => {
  const safeUsername = sanitizeFolderName(username);
  return join(USERS_STORAGE_PATH, `(${safeUsername}) ${userId}`);
};

export const getUserMediaPath = (userId: string, username: string): string => {
  return join(getUserFolderPath(userId, username), 'media');
};

export const createUserStorage = (userId : string , username : string) : string =>{
    const userFolderPath = getUserFolderPath(userId, username);

    mkdirSync(join(userFolderPath, 'media'), { recursive: true });

    return userFolderPath;
}

export const deleteUserStorage = (userId : string , username : string) : void =>{  

    const userFolderPath = getUserFolderPath(userId, username);

    rmSync(userFolderPath , {recursive : true , force : true});
}