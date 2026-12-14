-- Fix typos from auth_init (renames keep existing data)
ALTER TYPE "user_role" RENAME VALUE 'ruder' TO 'rider';
ALTER TYPE "user_status" RENAME VALUE 'suspend' TO 'suspended';
ALTER TYPE "auth_mehtod" RENAME TO "auth_method";