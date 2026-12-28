export interface Chapter {
  id: string
  sourceFile?: string
  title: string
  goal: string
  sections: {
    title: string
    text: string
    code?: string
    lang?: string
    note?: string
  }[]
  checks: string[]
  sources: [string, string][]
}

export const sca = 'https://sca.aliyun.com/docs/2025.x/'
export const boot = 'https://docs.spring.io/spring-boot/4.0/'
export const cloud = 'https://docs.spring.io/spring-cloud-'
export const k8s = 'https://kubernetes.io/zh-cn/docs/'
