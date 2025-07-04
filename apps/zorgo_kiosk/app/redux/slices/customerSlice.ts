import { createSlice, PayloadAction, createAsyncThunk } from "@reduxjs/toolkit";
import { lookupUserByPhone, User } from "../../services/mlApiService";

interface CustomerState {
  phoneNumber: string | null;
  userId: string | null;
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
}

const initialState: CustomerState = {
  phoneNumber: null,
  userId: null,
  status: "idle",
  error: null,
};

export const fetchCustomerByPhone = createAsyncThunk<
  { userId: string; phoneNumber: string },
  string,
  { rejectValue: string }
>(
  "customer/fetchByPhone",
  async (phoneNumber, { rejectWithValue }) => {
    try {
      const user = await lookupUserByPhone(phoneNumber);
      if (!user) {
        throw new Error("User not found or could not be created.");
      }
      return { userId: user.user_id, phoneNumber: user.phone_number };
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  }
);

const customerSlice = createSlice({
  name: "customer",
  initialState,
  reducers: {
    clearCustomer: (state) => {
      state.phoneNumber = null;
      state.userId = null;
      state.status = "idle";
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCustomerByPhone.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchCustomerByPhone.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.userId = action.payload.userId;
        state.phoneNumber = action.payload.phoneNumber;
      })
      .addCase(fetchCustomerByPhone.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload ?? "An unknown error occurred.";
      });
  },
});

export const { clearCustomer } = customerSlice.actions;
export default customerSlice.reducer; 