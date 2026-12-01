import {IUser} from "@/js/interfaces/IUser";
import r from "@/js/route";
import axios from "axios";
import {IParamsBase} from "@/js/interfaces/shared/IParamsBase";
import IPaginateBase from "@/js/interfaces/shared/IPaginateBase";


export interface GetUsersParams extends IParamsBase {
    name: string | null,
    roles: string[] | null,
    email: string | null,
    order: number | null,
    includeInGroupReportsList: number | null,
}

export class UserService {

    public async getUsers(params: Partial<GetUsersParams>): Promise<IPaginateBase<IUser>> {
        const response = await axios.get(r('users.list.users'), {
            params: params,
        });

        return response.data;
    }

    public async deleteUser(id: number) {
        const response = axios.delete(r('users.admin.delete') + id);
        return response
    }

    public async createUser(user: IUser) {
        const response = axios.post(r('users.admin.create'), user);
        return response
    }

    public async updateUser(user: IUser) {
        const response = axios.put(r('users.admin.edit') + user.id, user);
        return response
    }
}