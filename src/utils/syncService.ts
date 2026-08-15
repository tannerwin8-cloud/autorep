import { supabase } from "@/lib/supabaseClient";
import { db, storage } from "@/lib/firebaseClient";
import { doc, writeBatch, updateDoc } from "firebase/firestore";
import { ref, uploadString, getDownloadURL } from "firebase/storage";

/**
 * Synchronizes a specific dataset (e.g., 'products' or 'users') 
 * from Supabase to the corresponding collection in Firestore.
 * @param tableName - The table name in Supabase.
 * @param firestoreCollection - The collection path in Firestore.
 */
export async function syncDataFromSupabaseToFirebase(tableName: string, firestoreCollection: string): Promise<void> {
    console.log(`Starting sync from Supabase.${tableName} to Firebase.${firestoreCollection}`);

    try {
        // 1. Fetch data from Supabase
        const { data: supabaseData, error: supabaseError } = await supabase
            .from(tableName)
            .select('*')
            .order('id', { ascending: true }); // Assuming 'id' is the primary key

        if (supabaseError) {
            throw new Error(`Failed to fetch data from Supabase.${tableName}: ${supabaseError.message}`);
        }

        console.log(`Successfully fetched ${supabaseData ? supabaseData.length : 0} records from Supabase.`);

        // 2. Write/Update data in Firebase Firestore
        const batch = writeBatch(db);
        if (supabaseData) {
            for (const record of supabaseData) {
                // Assuming 'id' exists and is usable as the document ID, otherwise use a generated unique ID.
                const docId = record.id ? String(record.id) : `${tableName}-${Date.now()}`;

                // Prepare data for Firestore
                const firestoreDocRef = doc(db, firestoreCollection, docId);

                // Create a SetOption to prevent unnecessary updates if the data is identical
                batch.set(firestoreDocRef, record); 
            }
        }

        await batch.commit();
        console.log(`✅ Sync completed successfully! Data written to Firestore.${firestoreCollection}`);

    } catch (error) {
        console.error("❌ Synchronization failed:", error);
        // Re-throw or handle specific failure states for the calling component
        throw new Error(`Sync process aborted: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
}


/**
 * Example usage for syncing user profiles and then uploading a related image.
 */
export async function syncUserProfileAndImage(userId: string, profileData: any, imageUrl: string): Promise<void> {
    const usersCollection = "user_profiles";

    // 1. Sync Profile Data (Supabase -> Firestore)
    await syncDataFromSupabaseToFirebase("profiles", usersCollection); // Using a general call for simplicity

    // 2. Upload Image to Firebase Storage and update document reference
    try {
        const fileRef = ref(storage, `user_images/${userId}/${Date.now()}.jpg`);
        // Upload base64/data_url image
        await uploadString(fileRef, imageUrl, 'data_url');
        
        const downloadUrl = await getDownloadURL(fileRef);

        // 3. Update Firestore document with the new image URL
        const userDocRef = doc(db, usersCollection, userId);
        await updateDoc(userDocRef, {
            image_url: downloadUrl,
            syncedAt: new Date(),
        });
        console.log(`✅ User profile and image updated for user ${userId}`);

    } catch (error) {
        console.warn("Could not complete image sync step:", error);
    }
}

// You can export other specific sync functions here (e.g., syncProducts(), syncSettings())